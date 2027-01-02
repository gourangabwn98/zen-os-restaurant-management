// controllers/employeeController.js
import {
  createEmployee, updateEmployee, setEmployeeStatus, listEmployees,
  getEmployeeTodayStats, getEmployeePerformance, getWaiterOrderActivity, employeeRolesFor, listCustomRoles,
  resolveRange,
} from "../services/employeeService.js";
import { getStaffReport, getMyStaffStats } from "../services/staffReportService.js";
import { getMySummaryForRange, setEmployeeShift, shiftStateOf } from "../services/attendanceService.js";
import { buildActor } from "../services/orderService.js";
import { emitAttendanceUpdated, disconnectUserSockets } from "../sockets/socket.js";
import { getRoleFromUser } from "../services/orderService.js";
import { resolveTimezone } from "../utils/menuSchedule.js";

// Employee figures use the restaurant's calendar day, not the server's.
const restaurantTz = async (models) =>
  resolveTimezone((await models.RestaurantProfile.findOne().select("timezone").lean())?.timezone);

// ── Admin: manage employees ─────────────────────────────────────────────────
export const addEmployee = async (req, res) => {
  try {
    const { User } = req.models;
    const { name, phone, address, role, jobTitle } = req.body;
    const employee = await createEmployee({ User, name, phone, address, role, jobTitle, roles: employeeRolesFor(req.user) });
    res.status(201).json({ employee });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
};

export const getEmployees = async (req, res) => {
  try {
    const { User } = req.models;
    const { role, search, status } = req.query;
    const roles = employeeRolesFor(req.user);
    const employees = await listEmployees({ User, role, search, status, roles });
    // EMP-01: each person's current shift state (from their open session, if any).
    const open = await req.models.AttendanceSession.find({ employee: { $in: employees.map((e) => e._id) }, status: "OPEN" })
      .select("employee status presenceStatus managed").lean();
    const byEmp = new Map(open.map((s) => [String(s.employee), s]));
    res.json({
      employees: employees.map((e) => ({ ...e.toObject(), shiftState: shiftStateOf(byEmp.get(String(e._id))) })),
      categories: roles, // a manager can't add another manager
      customRoles: await listCustomRoles({ User }), // EMP-03
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getEmployeeById = async (req, res) => {
  try {
    const { User } = req.models;
    const employee = await User.findOne({ _id: req.params.id, role: { $in: employeeRolesFor(req.user) } })
      .select("-otp -otpExpiry -password");
    if (!employee) return res.status(404).json({ message: "Employee not found" });
    res.json({ employee });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const editEmployee = async (req, res) => {
  try {
    const { User } = req.models;
    const { name, address, role, jobTitle, hr } = req.body;
    const employee = await updateEmployee({ User, id: req.params.id, name, address, role, jobTitle, hr, roles: employeeRolesFor(req.user) });
    res.json({ employee });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
};

export const toggleEmployeeStatus = async (req, res) => {
  try {
    const { User } = req.models;
    const employee = await setEmployeeStatus({ User, id: req.params.id, status: req.body.status, roles: employeeRolesFor(req.user) });
    // A deactivated employee's open apps must stop receiving live data now,
    // not at their next reconnect (the handshake refuses that one).
    if (employee.status === "Inactive") disconnectUserSockets(employee._id);
    res.json({ employee });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
};

// GET /api/admin/employees/:id/stats?from=YYYY-MM-DD&to=YYYY-MM-DD
export const getEmployeeStatsById = async (req, res) => {
  try {
    const { User, Order } = req.models;
    const { from, to } = req.query;
    const employee = await User.findOne({ _id: req.params.id, role: { $in: employeeRolesFor(req.user) } });
    if (!employee) return res.status(404).json({ message: "Employee not found" });
    const stats = await getEmployeeTodayStats({ Order, employeeId: employee._id, role: employee.role, from, to, tz: await restaurantTz(req.models) });
    res.json({ employee: { _id: employee._id, name: employee.name, role: employee.role }, stats });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/admin/employees/performance?from=&to=&role=
export const getPerformanceReport = async (req, res) => {
  try {
    const { User, Order } = req.models;
    const { from, to, role } = req.query;
    const performance = await getEmployeePerformance({ User, Order, from, to, role, tz: await restaurantTz(req.models), roles: employeeRolesFor(req.user) });
    res.json({ performance });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/admin/employees/staff-report?from=YYYY-MM-DD&to=YYYY-MM-DD
// Admin / manager: per-employee orders taken / served / completed and the
// money each person recorded as paid (cash / online), plus every payment.
// Days are the restaurant's calendar days; no dates = today.
export const getStaffReportCtl = async (req, res) => {
  try {
    const { from, to } = req.query;
    const range = resolveRange(from, to, await restaurantTz(req.models));
    res.json(await getStaffReport({ models: req.models, ...range }));
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
};

// GET /api/employees/me/activity?from=&to= — waiter's own Activity tab.
// Own data only: employeeId is always req.user._id, never taken from the
// query string, same rule as getMyDashboard below.
export const getMyActivity = async (req, res) => {
  try {
    const { Order, AttendanceSession } = req.models;
    const { from, to } = req.query;
    const employeeId = req.user._id;

    const tz = await restaurantTz(req.models);
    const [orders, duty, performance] = await Promise.all([
      getWaiterOrderActivity({ Order, employeeId, from, to, tz }),
      getMySummaryForRange({ AttendanceSession, employeeId, from, to }),
      // Taken / served / completed / collected (cash, online) — own actions only.
      getMyStaffStats({ models: req.models, employeeId, ...resolveRange(from, to, tz) }),
    ]);

    res.json({
      orders,
      duty: { workingSeconds: duty.totalWorkingSeconds, breakSeconds: duty.totalBreakSeconds },
      performance,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
};

// ── Self-service: "my dashboard" — any logged-in employee, own data only ───
export const getMyDashboard = async (req, res) => {
  try {
    const { Order } = req.models;
    const role = getRoleFromUser(req.user);
    if (!["waiter","chef","admin","manager"].includes(role)) {
      return res.status(403).json({ message: "Not an employee account" });
    }
    const tz = await restaurantTz(req.models);
    const stats = role === "admin" || role === "manager"
      ? await getEmployeeTodayStats({ Order, employeeId: req.user._id, role: "waiter", tz }) // admins acting as staff, e.g. taking orders themselves
      : await getEmployeeTodayStats({ Order, employeeId: req.user._id, role, tz });
    res.json({
      employee: { _id: req.user._id, name: req.user.name, phone: req.user.phone, role },
      stats,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ── PATCH /api/admin/employees/:id/shift  { state } — EMP-01 ─────────────────
// The manager sets On Shift / On Break / Off Shift for someone (fallback for
// staff who forget, or have no app). Same session rules as self-service.
export const setShift = async (req, res) => {
  try {
    const { User, AttendanceSession, DutyHistory } = req.models;
    const employee = await User.findOne({ _id: req.params.id, role: { $in: employeeRolesFor(req.user) }, status: { $ne: "Inactive" } });
    if (!employee) return res.status(404).json({ message: "Employee not found" });
    const r = await setEmployeeShift({
      AttendanceSession, DutyHistory, employee, state: req.body?.state, reason: req.body?.reason, actor: buildActor(req.user),
    });
    if (r.changed) {
      emitAttendanceUpdated(req.tenantKey, {
        action: `MANAGER_${r.state}`, session: r.session,
        employee: { _id: employee._id, name: employee.name, role: employee.role },
      });
    }
    res.json({ state: r.state, changed: r.changed, session: r.session });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
};
