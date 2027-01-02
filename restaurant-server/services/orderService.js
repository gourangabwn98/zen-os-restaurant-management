// services/orderService.js
// ─────────────────────────────────────────────────────────────────────────────
// The single, reliable order system shared by the Customer app, Waiter app,
// and Admin panel. Every controller (customer ordering, waiter POS, admin
// dashboard) calls into these functions instead of writing to the Order
// collection directly, so pricing rules, status transitions, ownership
// checks, and KOT creation can never drift between the three surfaces.
// ─────────────────────────────────────────────────────────────────────────────

import { priceOrder, priceItems, computeTotals } from "../utils/pricing.js";
import { resolveCouponForOrder } from "./couponService.js";
import { getScheduleContext } from "./menuScheduleService.js";
import { normalizeOrderType, assertValidTransition, effectiveBillStatus, requiresPaidForTransition, ORDER_STATUSES, REOPEN_ON_ADD_FROM } from "../utils/orderStateMachine.js";
import { createKotJobForOrder, createKotChangeJob, diffOrderLines, kotCustomerName, kotCustomerPhone } from "./kotService.js";
import { normalizeDiningArea, tableDisplayNo, tableDisplayName, DINING_AREA_AC_ROOM } from "../utils/diningArea.js";
import { parseGuests, acChargeForNewOrder } from "./acServiceCharge.js";
import { findOrOpenTableSession, closeTableSession } from "./tableSessionService.js";
import { findNextMatch } from "./waitlistService.js";
import { signGuestOrderToken, verifyGuestOrderToken, verifyPaymentReturnToken } from "../utils/guestOrderToken.js";
import {
  deductStockForOrder, reverseStockForOrder, restockEditedOrder, calculateRecipeConsumption, validateInventoryForConsumption,
} from "./inventoryService.js";
import { isPhonePeConfigured } from "./paymentService.js";
import { isStaffRole, isManagementRole } from "../utils/roles.js";
import { assertServiceEnabled } from "../utils/serviceToggles.js";
import { assertWithinDiningRadius } from "../utils/diningRadius.js";
import { resolveCustomerPaymentMethod, isPayFirst, PAYMENT_METHODS, PAY_FIRST_WINDOW_MS } from "../utils/paymentMode.js";
import { parseDeliveryCheckout, deliveryPaymentOptions, resolveDeliveryPaymentMethod } from "../utils/delivery.js";

// ── Identity helpers ──────────────────────────────────────────────────────

/** Lowercase role: "admin" | "manager" | "waiter" | "chef" | "customer" — never trust req.body for this. */
export const getRoleFromUser = (user) => {
  if (!user) return "customer";
  if (user.isAdmin) return "admin";
  return user.role || "customer";
};

/** Uppercase order "source" enum value derived from the authenticated identity.
 * Deliberately only CUSTOMER/WAITER/ADMIN — chefs never *create* an order,
 * so "source" (who placed it) is a narrower concept than "actor" (who
 * performed a given action) below. */
export const getSourceFromUser = (user) => {
  const role = getRoleFromUser(user);
  if (isManagementRole(role)) return "ADMIN"; // a manager places orders as the office (utils/roles.js)
  if (role === "waiter") return "WAITER";
  return "CUSTOMER";
};

/** Uppercase actor role for audit fields (createdBy/confirmedBy/preparedBy/
 * readyBy/...). Broader than getSourceFromUser — chef is a legitimate actor
 * on an order (e.g. preparedBy) even though a chef can never be the order's
 * *source*. Getting this wrong would mis-attribute a chef's action as
 * "CUSTOMER" (getSourceFromUser's fallback), which is both misleading and
 * wrong for reporting/statistics. */
const getActorRole = (user) => {
  const role = getRoleFromUser(user);
  if (isManagementRole(role)) return "ADMIN"; // actor.name still says which person
  if (role === "waiter") return "WAITER";
  if (role === "chef") return "CHEF";
  if (role === "delivery") return "DELIVERY";
  return "CUSTOMER";
};

const buildActor = (user, fallbackName) => ({
  id:   user?._id || null,
  role: user ? getActorRole(user) : "GUEST",
  name: user?.name || user?.waiterName || fallbackName || (user ? "Staff" : "Guest"),
});

// ── Price a draft order — the ONE pricing path ─────────────────────────────
/**
 * Server-priced items + coupon + totals for a draft. Used by placeOrderTx AND
 * by the cart's live quote (POST /api/orders/quote), so the amount a customer
 * sees in the cart is computed by exactly the code that prices the stored
 * order. Prices/availability come from the DB (priceItems); the coupon is
 * validated against the server clock and the caller's login
 * (couponService.resolveCouponForOrder); totals are utils/pricing.computeTotals.
 */
export const priceOrderDraft = async ({ req, items, couponCode, isStaffOrder, restaurant, acServiceCharge = 0 }) => {
  const { MenuItem, RestaurantProfile } = req.models;
  const profile = restaurant !== undefined ? restaurant : await RestaurantProfile.findOne();
  const scheduleCtx = await getScheduleContext({ models: req.models, profile });
  const dbItems = await priceItems(items, MenuItem, scheduleCtx);
  // Coupons are a customer checkout feature: validated against the
  // server-priced item subtotal and the server clock (couponService); the
  // client only sends the code. Staff orders don't take one.
  const coupon = isStaffOrder ? null : await resolveCouponForOrder({
    models: req.models, code: couponCode, subtotal: dbItems.reduce((s, i) => s + i.price * i.qty, 0),
    isRegistered: Boolean(req.user), // guests can't apply coupons; audience rule
  });
  return { dbItems, coupon, ...computeTotals(dbItems, profile, coupon, { acServiceCharge }) };
};

// ── Place order ────────────────────────────────────────────────────────────
/**
 * Central "place an order" entry point for customer (guest or logged in),
 * waiter, and admin. Source and initial status are always derived from the
 * authenticated identity server-side — a client can never claim to be staff.
 *
 * Staff (waiter/admin) orders start CONFIRMED ("Placed"); customer orders
 * start PENDING_CONFIRMATION ("Awaiting confirmation") until staff accept
 * them (confirmOrderTx). A Placed order is editable until autoPrepareAt
 * (default 3 min), then sendToKitchenTx moves it to PREPARING with the stock
 * deduction + KOT in one transaction. Pay-first orders start
 * AWAITING_PAYMENT (utils/paymentMode.js).
 *
 * A waiter must be ON_DUTY to reach this at all — enforced by the
 * requireWaiterOnDuty route middleware (routes/orderRoutes.js), not here,
 * so it applies uniformly across every route this function is reachable
 * from without this function needing to know which route called it.
 */
// ── KH-07/KH-13: follow-up orders ──────────────────────────────────────────
// Statuses a follow-up may be added to: the order is accepted and still on
// the table / at the counter (same set as combinedBillService.COMBINABLE).
const FOLLOW_UP_PARENT_STATUSES = ["CONFIRMED", "PREPARING", "READY", "DELIVERED"].map((s) => {
  if (!ORDER_STATUSES.includes(s)) throw new Error(`orderService: unknown status ${s}`);
  return s;
});

/**
 * Validates `parentId` for a follow-up and returns what the new order
 * inherits. Staff only. The link always points at the ROOT order, so a
 * follow-up of a follow-up joins the same group. Refused once the original
 * order is cancelled, completed or its bill is settled — then it's a new order.
 * @returns {{ rootId, rootOrderNo, inherit: object }}
 */
export const resolveFollowUpParent = async ({ Order, parentId, user }) => {
  const fail = (message, statusCode = 400) => { const e = new Error(message); e.statusCode = statusCode; throw e; };
  const source = getSourceFromUser(user);
  if (source !== "ADMIN" && source !== "WAITER") fail("Only staff can add items to a running order", 403);
  if (!/^[a-f0-9]{24}$/i.test(String(parentId))) fail("Invalid order");
  const parent = await Order.findById(parentId);
  if (!parent) fail("Order not found", 404);
  const root = parent.parentOrder ? await Order.findById(parent.parentOrder) : parent;
  if (!root) fail("Order not found", 404);
  for (const o of [parent, root]) {
    if (!FOLLOW_UP_PARENT_STATUSES.includes(o.status))
      fail(`Order ${o.orderId} is no longer running — place a new order instead`, 409);
    if (effectiveBillStatus(o) === "SETTLED")
      fail(`The bill for ${o.orderId} is already settled — place a new order instead`, 409);
  }
  return {
    rootId: root._id,
    rootOrderNo: root.orderId || "",
    inherit: {
      orderType: root.orderType,
      tableNo: root.tableNo ?? undefined,
      customerName: root.guestName || "",
      customerPhone: root.guestPhone || "",
      tableToken: undefined,
      couponCode: undefined, // staff orders take no coupon anyway
    },
  };
};

/**
 * Duplicate-order (idempotency) lookup. The only index on idempotencyKey is
 * the PARTIAL unique index { $type: "string" } (config/getModels.js), and
 * MongoDB uses a partial index only when the query itself implies its filter.
 * A plain { idempotencyKey: k } doesn't, so it scanned the WHOLE orders
 * collection on every new order (measured: docs/performance-audit/11).
 * Same match as before: the path is a String, so Mongoose casts $eq to a
 * string exactly as it cast the plain value; uniqueness is still enforced by
 * the index on insert.
 */
export const idempotencyKeyFilter = (key) => ({ idempotencyKey: { $eq: key, $type: "string" } });

/**
 * A replayed idempotency key returns the original order ONLY to the identity
 * that placed it (same user id). Keys are unique across the restaurant (the
 * index), so a key sent by someone else still can never create a second
 * order — but it used to hand them the other customer's full order (name,
 * phone, items, total). Now: 409, no order data. Legitimate retries (double
 * tap, network retry, app resume) always come from the same login.
 * Restaurant scope: one database per restaurant (CLAUDE.md rule 1).
 */
const assertSameOrderRequester = (order, user) => {
  const owner = order.user?._id ?? order.user;
  if (owner && user && String(owner) === String(user._id)) return order;
  const err = new Error("This order request can't be repeated. Please place the order again.");
  err.statusCode = 409;
  err.code = "IDEMPOTENCY_KEY_CONFLICT";
  throw err;
};

export const placeOrderTx = async ({ req, body }) => {
  // Chefs are kitchen-only — placing an order (as themselves or as an
  // accidental "customer" via getSourceFromUser's fallback) is outside
  // their role entirely, and not something the Kitchen app's UI ever
  // triggers, so this should only ever fire on a direct/malicious API call.
  if (getRoleFromUser(req.user) === "chef") {
    const err = new Error("Chef accounts cannot place orders");
    err.statusCode = 403;
    throw err;
  }
  // Same for delivery partners — they carry orders, they don't create them.
  if (getRoleFromUser(req.user) === "delivery") {
    const err = new Error("Delivery partner accounts cannot place orders");
    err.statusCode = 403;
    throw err;
  }

  // Customers must be logged in to order (no guest orders). Staff are always
  // logged in. Browsing the menu and the cart price quote stay open to all.
  if (!req.user) {
    const err = new Error("Please log in to place an order");
    err.statusCode = 401;
    throw err;
  }

  const { Order, MenuItem, RestaurantProfile, Table, TableSession } = req.models;

  // KH-07/KH-13: "add items" to a running order after its KOT → a linked
  // follow-up order. Where it belongs (type, table, area, customer) is copied
  // from the original order — never taken from the client.
  const followUp = body.parentOrder ? await resolveFollowUpParent({ Order, parentId: body.parentOrder, user: req.user }) : null;
  const effBody = followUp ? { ...body, ...followUp.inherit } : body;
  const {
    items, orderType, tableNo, tableToken, notes,
    customerName, customerPhone, paymentMethod, idempotencyKey, priority, couponCode,
  } = effBody;
  const guests = parseGuests(body.guests); // KH-11: Indoor-AC only (see below)

  const source       = getSourceFromUser(req.user);
  const isStaffOrder = source === "ADMIN" || source === "WAITER";
  const normalizedType = normalizeOrderType(orderType);

  // Performance: three independent READS in one round trip instead of three
  // in a row — the idempotency replay check, the restaurant settings and the
  // table. Nothing is written yet; the replay is still answered first.
  const [existing, restaurant, tableDoc] = await Promise.all([
    idempotencyKey ? Order.findOne(idempotencyKeyFilter(idempotencyKey)) : null,
    RestaurantProfile.findOne(),
    normalizedType === "DINE_IN" && tableNo ? Table.findOne({ tableNo: Number(tableNo) }) : null,
  ]);

  // ── Idempotency: replay-safe "place order" ────────────────────────────────
  if (existing) return { order: assertSameOrderRequester(existing, req.user), alreadyExisted: true };

  if (normalizedType === "DINE_IN" && !tableNo) {
    const err = new Error("Table number is required for dine-in orders");
    err.statusCode = 400;
    throw err;
  }

  // SET-01: a customer can't order a service the restaurant switched off.
  if (!isStaffOrder) assertServiceEnabled(restaurant, normalizedType);
  // Customer dine-in orders are location-gated from the authoritative profile.
  // Staff orders intentionally retain their existing workflow.
  if (!isStaffOrder && normalizedType === "DINE_IN") assertWithinDiningRadius({ profile: restaurant, location: body.location });

  // ── Payment method (utils/paymentMode.js) ─────────────────────────────────
  // Customers are held to the restaurant's payment mode; a pay-first order
  // (Online + PhonePe) starts AWAITING_PAYMENT and stays invisible to staff
  // until a verified payment promotes it (promotePaidOrder). Staff-keyed
  // orders are taken in person and only need a valid method.
  const phonePeEnabled = isPhonePeConfigured();
  let method;
  if (isStaffOrder) {
    method = paymentMethod ?? "Cash";
    if (!PAYMENT_METHODS.includes(method)) {
      const err = new Error(`paymentMethod must be one of: ${PAYMENT_METHODS.join(", ")}`);
      err.statusCode = 400;
      throw err;
    }
  } else if (normalizedType === "ONLINE") {
    // Home delivery has its OWN payment policy (Admin → Delivery → Payment,
    // utils/delivery.js): Cash on Delivery by default, Online only when the
    // admin enabled it AND PhonePe is configured. COD never depends on
    // PhonePe. Dine-in / takeaway are untouched (paymentMode below).
    method = resolveDeliveryPaymentMethod({
      requested: paymentMethod, options: deliveryPaymentOptions({ profile: restaurant, phonePeEnabled }),
    });
  } else {
    method = resolveCustomerPaymentMethod({ requested: paymentMethod, mode: restaurant?.paymentMode, phonePeEnabled });
  }
  // Online → pay-first (AWAITING_PAYMENT); COD → the normal customer flow
  // (PENDING_CONFIRMATION, staff accept) and the rider collects the cash.
  const payFirst = !isStaffOrder && isPayFirst(method, phonePeEnabled);

  // Home delivery (customer checkout): the address/pin must lie inside the
  // delivery range. Staff orders keep their existing ONLINE behaviour (no
  // address → no rider job).
  let deliveryAddress = null;
  if (!isStaffOrder && normalizedType === "ONLINE") {
    deliveryAddress = parseDeliveryCheckout({ profile: restaurant, delivery: body.delivery });
  }

  // ── Table / QR verification (soft — see schema comment) + session ─────────
  let tableSessionId = null;
  let tableVerified  = false;
  let isCustomerQr   = false;
  let tableArea      = ""; // the table's configured area (Table Management)
  let tableDisplay   = null; // its number within that area ("Indoor-AC 1" → 1)
  let ac             = {};   // KH-11: Indoor-AC guest charge fields
  const dineInTable  = normalizedType === "DINE_IN" && tableNo;

  if (dineInTable) {
    if (!tableDoc || tableDoc.status !== "Active") {
      const err = new Error(`Table ${tableNo} is not available`);
      err.statusCode = 400;
      throw err;
    }

    tableArea = tableDoc.diningArea || "";
    tableDisplay = tableDisplayNo(tableDoc);
    if (isStaffOrder) {
      tableVerified = true; // trusted staff placing the order in person
    } else if (tableToken) {
      tableVerified = !!tableDoc.qrToken && tableToken === tableDoc.qrToken;
      if (!tableVerified) {
        const err = new Error("Invalid table QR code — please rescan the QR at your table.");
        err.statusCode = 400;
        throw err;
      }
      isCustomerQr = true;
    }
    // else: guest didn't send a token (today's customer app doesn't yet) —
    // order still proceeds, just tableVerified stays false for audit/reporting.
  }

  // KH-11: Indoor-AC → the guest count entered on the order form is required
  // and priced into the subtotal (guests × rate) — once per table visit: not
  // on a follow-up, nor while the table's open session already has a counted
  // order. Checked BEFORE the session opens, so a missing count never leaves
  // the table marked occupied.
  const isAcRoom = !!dineInTable && normalizeDiningArea(tableArea, normalizedType) === DINING_AREA_AC_ROOM;
  const countedAlready = async () => {
    if (!(isAcRoom && (isStaffOrder || isCustomerQr) && !followUp)) return false;
    const open = await TableSession.findOne({ tableNo: tableDoc.tableNo, status: "OPEN" });
    return !!open && !!(await Order.findOne({ tableSession: open._id, status: { $ne: "CANCELLED" }, guests: { $gt: 0 } }));
  };

  // Performance: pricing (+ the stock check that needs its result) and the
  // Indoor-AC lookups are all READS and don't depend on each other — run them
  // together. Every check still passes BEFORE anything is written: the table
  // session only opens below. (Stock is now also checked before the session
  // opens — a stock failure no longer leaves the table marked occupied.)
  const [draft, alreadyCounted] = await Promise.all([
    priceOrderDraft({ req, items, couponCode, isStaffOrder, restaurant }).then(async (d) => {
      // Fail now — not minutes later at the kitchen — if stock clearly can't
      // cover it. (Deduction itself still happens exactly once, at
      // sendToKitchenTx, guarded atomically.)
      await assertStockForItems({ models: req.models, items: d.dbItems });
      return d;
    }),
    countedAlready(),
  ]);
  const { dbItems, coupon } = draft;

  if (dineInTable) {
    ac = acChargeForNewOrder({ isAcRoom, isStaffOrder, isCustomerQr, isFollowUp: !!followUp, alreadyCounted, guests, profile: restaurant });

    // A pay-first order must not occupy the table until it's paid — it joins
    // the table session in promotePaidOrder instead.
    if (!payFirst) {
      const sessionActor = buildActor(req.user, customerName);
      const session = await findOrOpenTableSession({ TableSession, Table, table: tableDoc, actor: sessionActor });
      tableSessionId = session._id;
    }
  }

  // Staff (waiter/admin) orders start CONFIRMED ("Placed") — the person
  // keying it in IS the acceptance. Customer orders start
  // PENDING_CONFIRMATION ("Awaiting confirmation") until a waiter/admin
  // accepts them (confirmOrderTx). A Placed order stays editable until
  // autoPrepareAt (RestaurantProfile.editWindowMinutes, default 3), then
  // sendToKitchenTx moves it to PREPARING and prints the KOT.
  const initialStatus = payFirst ? "AWAITING_PAYMENT" : isStaffOrder ? "CONFIRMED" : "PENDING_CONFIRMATION";
  const { subtotal, tax, serviceCharge, discount, total } = ac.acServiceCharge
    ? computeTotals(dbItems, restaurant, coupon, { acServiceCharge: ac.acServiceCharge })
    : draft;
  const actor = buildActor(req.user, customerName);
  const now = new Date();
  const autoPrepareAt = initialStatus === "CONFIRMED" ? new Date(now.getTime() + editWindowMs(restaurant)) : null;

  const orderPayload = {
    user:          req.user ? req.user._id : null,
    isGuest:       !req.user,
    items:         dbItems,
    subtotal, tax, serviceCharge, discount, total,
    ...ac, // KH-11: { guests, acServiceRate, acServiceCharge } on a counted Indoor-AC order
    coupon,
    orderType:     normalizedType,
    tableNo:       tableNo ? Number(tableNo) : null,
    // Area (Indoor / AC Room / Garden) comes from the TABLE the admin set up —
    // never from the client — so every order at an AC Room table is AC Room.
    diningArea:    normalizeDiningArea(tableArea, normalizedType),
    // How people know this table ("Indoor-AC 1") — snapshotted for screens / KOT / bill.
    tableDisplayNo: tableDisplay,
    tableName:     tableDisplay != null ? tableDisplayName(tableArea, tableDisplay) : "",
    // KH-07: link to the original order (root) when this is a follow-up.
    parentOrder:   followUp ? followUp.rootId : null,
    parentOrderNo: followUp ? followUp.rootOrderNo : "",
    tableSession:  tableSessionId,
    tableVerified,
    source,
    createdBy:     actor,
    status:        initialStatus,
    confirmedBy:   initialStatus === "CONFIRMED" ? actor : null,
    confirmedAt:   initialStatus === "CONFIRMED" ? now : null,
    // A customer may cancel while it's awaiting confirmation (the state
    // machine stops them once staff accept it) — no time limit.
    cancelDeadline: null,
    autoPrepareAt,
    notes:         notes || "",
    waiterName:    source === "WAITER" ? (req.user?.waiterName || req.user?.name || "") : "",
    waiterId:      source === "WAITER" ? req.user?._id : null,
    // Staff-only — a customer/guest can never mark their own order urgent.
    priority:      isStaffOrder && priority === "URGENT" ? "URGENT" : "NORMAL",
    guestName:     customerName  || deliveryAddress?.contactName || "",
    guestPhone:    customerPhone || deliveryAddress?.contactPhone || "",
    deliveryAddress,
    paymentMethod: method,
    paymentStatus: "PENDING_VERIFICATION",
    billStatus:    "OPEN", // BIL-02 — only billingService settles it
    paymentDeadline: payFirst ? new Date(now.getTime() + PAY_FIRST_WINDOW_MS) : null,
    idempotencyKey: idempotencyKey || undefined,
    statusHistory: [{ status: initialStatus, changedBy: actor, changedAt: now, note: payFirst ? "Order placed — waiting for online payment" : "Order placed" }],
  };

  // Single insert — no stock or KOT is written until the order goes to
  // PREPARING, so no transaction is needed here.
  let order;
  try {
    order = await Order.create(orderPayload);
  } catch (err) {
    // Only treat a duplicate-key error as an idempotent replay when we
    // actually HAVE a key to look the original up by. Without the
    // `&& idempotencyKey` guard, a keyless order that hit any 11000 would
    // `findOne({ idempotencyKey: undefined })` → `findOne({})` → return an
    // arbitrary existing order as a false success.
    if (err?.code === 11000 && err.keyPattern?.idempotencyKey && idempotencyKey) {
      const raced = await Order.findOne(idempotencyKeyFilter(idempotencyKey));
      if (raced) return { order: assertSameOrderRequester(raced, req.user), alreadyExisted: true };
    }
    throw err;
  }

  if (tableSessionId) {
    await TableSession.findByIdAndUpdate(tableSessionId, { $addToSet: { orders: order._id } });
  }

  const guestAccessToken = !req.user ? signGuestOrderToken(order._id) : null;

  // Edit window of 0 minutes → a staff order goes straight to PREPARING.
  let kotJob = null, kotCreated = false, inventoryAlerts = [];
  if (autoPrepareAt && autoPrepareAt.getTime() <= now.getTime()) {
    const sent = await sendToKitchenTx({
      models: req.models, db: req.db, orderId: order._id, actor, role: getRoleFromUser(req.user),
    });
    ({ order, kotJob, kotCreated, inventoryAlerts } = sent);
  }

  return { order, alreadyExisted: false, kotJob, kotCreated, guestAccessToken, inventoryAlerts };
};

// ── Edit window helpers ────────────────────────────────────────────────────
const SYSTEM_ACTOR = { id: null, role: null, name: "System" };
const MAX_EDIT_WINDOW_MIN = 15;

/** RestaurantProfile.editWindowMinutes → ms (default 3 min, clamped 0–15). */
export const editWindowMs = (profile) => {
  const raw = profile?.editWindowMinutes == null ? NaN : Number(profile.editWindowMinutes);
  const min = Number.isFinite(raw) ? Math.min(MAX_EDIT_WINDOW_MIN, Math.max(0, raw)) : 3;
  return min * 60 * 1000;
};

/** ORD-01: when a held order's KOT fires — placedAt + window, never before now. */
export const holdUntil = ({ placedAt, now = new Date(), profile }) => {
  const placed = placedAt ? new Date(placedAt).getTime() : now.getTime();
  return new Date(Math.max(now.getTime(), placed + editWindowMs(profile)));
};

/** Throws 409 (listing what's short) if stock can't cover these order lines. */
const assertStockForItems = async ({ models, items }) => {
  const { Recipe, InventoryItem } = models;
  const consumption = await calculateRecipeConsumption({ Recipe, order: { items } });
  await validateInventoryForConsumption({ InventoryItem, consumption });
};

// ── Send to kitchen (CONFIRMED "Placed" → PREPARING) ───────────────────────
/**
 * The single place an order reaches the kitchen: the edit-window timer
 * (role "system"), "Start preparing" (admin/waiter/chef), or a 0-minute
 * window. ONE transaction: the status write (conditional on CONFIRMED, so it
 * can only ever happen once), the stock deduction and the KOT job — the KOT
 * prints exactly when the order becomes PREPARING, and stock never moves
 * without a ticket.
 */
export const sendToKitchenTx = async ({ models, db, orderId, actor, role }) => {
  const { Order, KOTJob } = models;
  const current = await Order.findById(orderId);
  if (!current) {
    const err = new Error("Order not found");
    err.statusCode = 404;
    throw err;
  }
  assertValidTransition(current.status, "PREPARING", role);

  // KH-08: customer's name for the paper KOT (account name only on a
  // customer-placed order — kotService.kotCustomerName). Read before the
  // transaction and never fatal: a failed lookup just leaves the line out.
  // The phone follows the same rule (kotService.kotCustomerPhone).
  let customerName = "", customerPhone = "";
  try {
    const account = (!current.guestName || !current.guestPhone) && current.user && models.User
      ? await models.User.findById(current.user).select("name phone").lean()
      : null;
    customerName = kotCustomerName(current, account?.name || "");
    customerPhone = kotCustomerPhone(current, account?.phone || "");
  } catch { customerName = kotCustomerName(current, ""); customerPhone = kotCustomerPhone(current, ""); }

  const session = await db.startSession();
  let sentOrder, kotResult, inventoryAlerts = [];
  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const updated = await Order.findOneAndUpdate(
        { _id: orderId, status: "CONFIRMED" },
        {
          $set: { status: "PREPARING", preparedBy: actor, preparingAt: now, autoPrepareAt: null, sendError: "" },
          $push: { statusHistory: { status: "PREPARING", changedBy: actor, changedAt: now } },
        },
        { returnDocument: "after", session },
      );
      if (!updated) {
        const err = new Error("This order is no longer Placed (already preparing or cancelled)");
        err.statusCode = 409;
        throw err;
      }
      sentOrder = updated;
      const stockResult = await deductStockForOrder({ models, order: updated, actor, session });
      inventoryAlerts = stockResult.alerts || [];
      kotResult = await createKotJobForOrder({ KOTJob, order: updated, actor, session, customerName, customerPhone });
    });
  } finally {
    session.endSession();
  }

  return { order: sentOrder, kotJob: kotResult.job, kotCreated: kotResult.created, inventoryAlerts };
};

// ── Accept a customer order (PENDING_CONFIRMATION → CONFIRMED "Placed") ────
/**
 * Admin/waiter accepts it. Atomic, so two staff tapping at once can't both
 * win. Starts the edit window; no stock or KOT yet (that's at PREPARING).
 * With a 0-minute window it goes on to PREPARING straight away.
 * Returns { order, kotJob?, kotCreated?, inventoryAlerts? }.
 */
export const confirmOrderTx = async ({ req, orderId }) => {
  const { Order, RestaurantProfile } = req.models;
  const role = getRoleFromUser(req.user);
  const current = await Order.findById(orderId);
  if (!current) {
    const err = new Error("Order not found");
    err.statusCode = 404;
    throw err;
  }
  assertValidTransition(current.status, "CONFIRMED", role);

  const actor = buildActor(req.user);
  const now = new Date();
  // ORD-01: the change window counts from when the customer PLACED the order,
  // not from acceptance — accepted within 3 min, the KOT still fires 3 min
  // after placing; accepted later, it goes to the kitchen straight away.
  const autoPrepareAt = holdUntil({ placedAt: current.createdAt, now, profile: await RestaurantProfile.findOne() });
  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: "PENDING_CONFIRMATION" },
    {
      $set: { status: "CONFIRMED", confirmedBy: actor, confirmedAt: now, autoPrepareAt, sendError: "" },
      $push: { statusHistory: { status: "CONFIRMED", changedBy: actor, changedAt: now, note: "Order accepted" } },
    },
    { returnDocument: "after" },
  );
  if (!updated) {
    const err = new Error("Order is no longer awaiting confirmation (already accepted or cancelled)");
    err.statusCode = 409;
    throw err;
  }
  if (autoPrepareAt.getTime() <= now.getTime()) {
    return sendToKitchenTx({ models: req.models, db: req.db, orderId, actor, role });
  }
  return { order: updated, kotJob: null, kotCreated: false, inventoryAlerts: [] };
};

/**
 * Background tick (server.js): moves every Placed order whose edit window
 * has run out to PREPARING (KOT prints). If that fails (e.g. an ingredient ran out meanwhile)
 * the order is parked with `sendError` for staff to sort out — it is not
 * retried every tick. Safe on several instances: sendToKitchenTx's write is
 * conditional on PENDING_CONFIRMATION, so only one caller ever wins.
 */
export const autoSendDueOrders = async ({ models, db, now = new Date(), onSent, onFailed, limit = 50 }) => {
  const { Order } = models;
  const due = await Order.find({
    status: "CONFIRMED", autoPrepareAt: { $ne: null, $lte: now }, sendError: { $in: ["", null] },
  }).select("_id").limit(limit).lean();

  const results = { sent: 0, failed: 0 };
  for (const { _id } of due) {
    try {
      const r = await sendToKitchenTx({ models, db, orderId: _id, actor: SYSTEM_ACTOR, role: "system" });
      results.sent++;
      onSent?.(r);
    } catch (err) {
      if (err.statusCode === 409 && /no longer Placed/.test(err.message)) continue; // lost a race — fine
      const parked = await Order.findOneAndUpdate(
        { _id, status: "CONFIRMED" },
        { $set: { sendError: String(err.message || "Could not start preparing").slice(0, 300), autoPrepareAt: null } },
        { returnDocument: "after" },
      );
      results.failed++;
      if (parked) onFailed?.(parked);
    }
  }
  return results;
};

// ── Edit an order while it is still editable ───────────────────────────────
// ORD-01 — held orders: awaiting acceptance, or Placed before its KOT fires.
export const EDITABLE_STATUSES = ["PENDING_CONFIRMATION", "CONFIRMED"];
// Staff (admin / manager / waiter): the kitchen already has it — cooking,
// ready or served — and the bill is still open. Items added to a Ready / Served order
// send it back to Cooking for them (REOPEN_ON_ADD_FROM).
export const SENT_EDITABLE_STATUSES = ["PREPARING", "READY", "DELIVERED"];

const editError = (message, statusCode) => Object.assign(new Error(message), { statusCode });

// paymentService sets payment.state PENDING + lastCheckedAt when a PhonePe
// attempt starts, and re-stamps lastCheckedAt on every status check.
const PAYMENT_IN_PROGRESS_MS = 15 * 60 * 1000;
export const isOnlinePaymentInProgress = (order, now = Date.now()) => {
  const p = order?.payment;
  if (order?.paymentStatus === "PAID" || p?.provider !== "PHONEPE" || p?.state !== "PENDING") return false;
  const last = p.lastCheckedAt ? new Date(p.lastCheckedAt).getTime() : 0;
  return now - last < PAYMENT_IN_PROGRESS_MS;
};

const validateEditPayload = ({ items, revision }) => {
  if (!Number.isInteger(revision)) throw editError("revision is required", 400);
  if (!Array.isArray(items) || items.length === 0)
    throw editError("An order needs at least one item — cancel it instead of removing everything", 400);
  if (items.length > 50) throw editError("Too many lines in one order", 400);
  for (const it of items) {
    if (!it?.menuItemId || !Number.isInteger(Number(it.qty)) || Number(it.qty) < 1 || Number(it.qty) > 99)
      throw editError("Each item needs a menu item and a quantity from 1 to 99", 400);
  }
};

const changeNote = (order, actor, total) => (order.paymentStatus === "PAID" && total !== order.total
  ? `Order changed by ${actor.name} after payment — paid ₹${order.total}, new total ₹${total}`
  : `Order changed by ${actor.name}`);

// The coupon's own terms are re-applied (the order keeps its snapshot); it
// stops discounting if the change took the order below its minimum.
const couponDroppedNote = (order, discount) => (order.coupon && order.discount > 0 && discount === 0
  ? ` — coupon ${order.coupon.code} no longer applies (below ₹${order.coupon.minOrderAmount} minimum)`
  : "");

/**
 * Staff (admin / manager / waiter) change an order the kitchen already has
 * (PREPARING, READY or DELIVERED, bill open; added items send a Ready/Served
 * order back to PREPARING). ONE transaction, like sendToKitchenTx:
 *   1. the item/total write — conditional on status, stock state and the
 *      optimistic `revision`, so two editors can't both win;
 *   2. stock: what the old items took goes back, the new items are deducted
 *      (inventoryService.restockEditedOrder) — stock matches the final order;
 *   3. a KOT change slip listing only what changed (kotService.createKotChangeJob).
 * An item the order already had at least as many of is kept even if it is
 * sold out / out of hours now; anything added is checked like a new order.
 * Returns { order, kotChange: { job, created }, inventoryAlerts }.
 */
const modifySentOrderTx = async ({ req, order, items, revision }) => {
  const { Order, MenuItem, RestaurantProfile, KOTChangeJob } = req.models;
  const restaurant = await RestaurantProfile.findOne();
  const scheduleCtx = await getScheduleContext({ models: req.models, profile: restaurant });

  const qtyBy = (list, idOf) => list.reduce((m, i) => m.set(String(idOf(i)), (m.get(String(idOf(i))) || 0) + Number(i.qty)), new Map());
  const had = qtyBy(order.items, (i) => i.menuItem);
  const want = qtyBy(items, (i) => i.menuItemId);
  const keepIds = new Set([...want].filter(([id, q]) => q <= (had.get(id) || 0)).map(([id]) => id));

  if (effectiveBillStatus(order) === "SETTLED") throw editError("This bill is already settled — place a new order instead", 409);

  const { dbItems, subtotal, tax, serviceCharge, discount, total } = await priceOrder({
    items, MenuItem, restaurantProfile: restaurant, scheduleCtx, coupon: order.coupon, acServiceCharge: order.acServiceCharge, keepIds,
  });

  const actor = buildActor(req.user);
  // Ready / Served and something was added → back to Cooking for the new
  // items (same order no.); the cook marks it Ready again, then Served.
  const reopen = REOPEN_ON_ADD_FROM.includes(order.status) && diffOrderLines(order.items, dbItems).added.length > 0;
  const nextStatus = reopen ? "PREPARING" : order.status;
  const note = `${changeNote(order, actor, total)} (kitchen already had it — change slip sent)${reopen ? " — back to Cooking for the added items" : ""}${couponDroppedNote(order, discount)}`;

  const session = await req.db.startSession();
  let updated, kotChange, inventoryAlerts = [];
  try {
    await session.withTransaction(async () => {
      updated = await Order.findOneAndUpdate(
        {
          _id: order._id, status: order.status, stockDeducted: true, stockReversed: { $ne: true },
          revision: revision === 0 ? { $in: [0, null] } : revision,
        },
        {
          $set: {
            items: dbItems, subtotal, tax, serviceCharge, discount, total,
            ...(reopen && { status: nextStatus, preparingAt: new Date() }), // kitchen timer counts the new items
          },
          $inc: { revision: 1 },
          $push: { statusHistory: { status: nextStatus, changedBy: actor, changedAt: new Date(), note } },
        },
        { returnDocument: "after", session },
      );
      if (!updated) {
        const fresh = await Order.findById(order._id).select("status revision").session(session);
        throw editError(!SENT_EDITABLE_STATUSES.includes(fresh?.status)
          ? "This order has just been completed or cancelled and can't be changed"
          : "Someone else changed this order a moment ago — please review it and try again", 409);
      }
      const stock = await restockEditedOrder({ models: req.models, before: order, after: updated, actor, session });
      inventoryAlerts = stock.alerts || [];
      kotChange = await createKotChangeJob({ KOTChangeJob, before: order, after: updated, actor, session });
    });
  } finally {
    session.endSession();
  }

  // Re-read: the stock step wrote stockDeductions + making costs.
  return { order: await Order.findById(order._id), kotChange, inventoryAlerts };
};
/**
 * Replaces the order's items (add / remove / change qty / notes) while it is
 * still PENDING_CONFIRMATION. Admin and waiter may always edit; the customer
 * (owner, or guest with their order token) may too — except once it has been
 * paid online, since the paid amount would no longer match.
 *
 * Prices are re-derived server-side from the menu (utils/pricing.js), never
 * taken from the client. `revision` must be the order's current revision —
 * a stale one (someone else edited first) is refused with 409, as is an edit
 * racing the send to the kitchen (the write is conditional on the status).
 */
export const modifyOrderItemsTx = async ({ req, orderId, items, revision }) => {
  const { Order, MenuItem, RestaurantProfile } = req.models;
  const order = await Order.findById(orderId);
  if (!order) {
    const err = new Error("Order not found");
    err.statusCode = 404;
    throw err;
  }

  const role = getRoleFromUser(req.user);
  const isStaff = isStaffRole(role);
  if (!isStaff && order.orderType === "DINE_IN") {
    const restaurant = await RestaurantProfile.findOne();
    assertWithinDiningRadius({ profile: restaurant, location: req.body?.location });
  }
  if (role === "chef") {
    const err = new Error("Chef accounts cannot edit orders");
    err.statusCode = 403;
    throw err;
  }
  if (!isStaff) {
    // Strict ownership (stricter than viewing): owner, or a valid guest token.
    const owner = order.user?._id ?? order.user;
    const ok = req.user
      ? owner && String(owner) === String(req.user._id)
      : verifyGuestOrderToken(req.headers["x-guest-order-token"], order._id);
    if (!ok) {
      const err = new Error("Not authorized to edit this order");
      err.statusCode = 403;
      throw err;
    }
    if (order.paymentStatus === "PAID") {
      const err = new Error("This order is already paid — please ask a waiter to change it");
      err.statusCode = 409;
      throw err;
    }
  }

  validateEditPayload({ items, revision });

  // A PhonePe payment started for the current total and still running
  // (PENDING, checked in the last few minutes): changing the items now would
  // make the paid amount not match the order. An abandoned attempt stops
  // blocking once nobody has checked it for PAYMENT_IN_PROGRESS_MS.
  if (isOnlinePaymentInProgress(order)) {
    throw editError("An online payment for this order is in progress — wait for it to finish, then add items", 409);
  }

  // Staff (admin / manager / waiter): also once the kitchen has it (cooking,
  // ready or served, bill open) — stock is re-counted and the kitchen gets a
  // change slip. A chef was refused above; customers never get here.
  if (SENT_EDITABLE_STATUSES.includes(order.status) && order.stockDeducted && isStaff) {
    return modifySentOrderTx({ req, order, items, revision });
  }

  // ORD-01: changeable from the moment it is placed until its KOT fires —
  // while awaiting acceptance or Placed (held), never once it has reached the
  // kitchen (no KOT / stock yet — an admin could move a later order back).
  if (!EDITABLE_STATUSES.includes(order.status) || order.stockDeducted) {
    const err = new Error(
      order.status === "AWAITING_PAYMENT" ? "Pay for the order first, or cancel it and order again"
      : "This order is already being prepared and can't be changed");
    err.statusCode = 409;
    throw err;
  }

  const restaurant = await RestaurantProfile.findOne();
  const scheduleCtx = await getScheduleContext({ models: req.models, profile: restaurant });
  const had = order.items.reduce((m, i) => m.set(String(i.menuItem), (m.get(String(i.menuItem)) || 0) + Number(i.qty || 0)), new Map());
  const want = items.reduce((m, i) => m.set(String(i.menuItemId), (m.get(String(i.menuItemId)) || 0) + Number(i.qty || 0)), new Map());
  const keepIds = new Set([...want].filter(([id, qty]) => qty <= (had.get(id) || 0)).map(([id]) => id));
  const { dbItems, subtotal, tax, serviceCharge, discount, total } =
    await priceOrder({ items, MenuItem, restaurantProfile: restaurant, scheduleCtx, coupon: order.coupon, acServiceCharge: order.acServiceCharge, keepIds }); // KH-11: keep it
  await assertStockForItems({ models: req.models, items: dbItems });

  const actor = buildActor(req.user, order.guestName);
  const note = changeNote(order, actor, total) + couponDroppedNote(order, discount);

  const updated = await Order.findOneAndUpdate(
    // revision 0 also matches orders saved before the field existed (no field).
    { _id: orderId, status: order.status, stockDeducted: { $ne: true }, revision: revision === 0 ? { $in: [0, null] } : revision },
    {
      $set: { items: dbItems, subtotal, tax, serviceCharge, discount, total },
      $inc: { revision: 1 },
      $push: { statusHistory: { status: order.status, changedBy: actor, changedAt: new Date(), note } },
    },
    { returnDocument: "after" },
  );
  if (!updated) {
    const fresh = await Order.findById(orderId).select("status revision");
    const err = new Error(!EDITABLE_STATUSES.includes(fresh?.status)
      ? "This order has just started preparing and can't be changed"
      : "Someone else changed this order a moment ago — please review it and try again");
    err.statusCode = 409;
    throw err;
  }
  return { order: updated };
};

// ── Cancel order ────────────────────────────────────────────────────────────
/**
 * Handles all three callers:
 *  - logged-in customer cancelling their own order (pre-confirmation only)
 *  - guest cancelling via their per-order guest token
 *  - staff (waiter/admin) cancelling per the role rules in orderStateMachine
 */
export const cancelOrderTx = async ({ req, orderId, reason }) => {
  const { Order } = req.models;
  const order = await Order.findById(orderId);
  if (!order) {
    const err = new Error("Order not found");
    err.statusCode = 404;
    throw err;
  }

  let role, actor;

  if (req.user) {
    role = getRoleFromUser(req.user);
    const isStaff = isStaffRole(role);
    if (!isStaff && String(order.user) !== String(req.user._id)) {
      const err = new Error("You can only cancel your own order");
      err.statusCode = 403;
      throw err;
    }
    actor = buildActor(req.user);
  } else {
    const token = req.headers["x-guest-order-token"];
    if (!verifyGuestOrderToken(token, order._id)) {
      const err = new Error("Not authorized to cancel this order");
      err.statusCode = 403;
      throw err;
    }
    role = "customer";
    actor = { id: null, role: "GUEST", name: order.guestName || "Guest" };
  }

  assertValidTransition(order.status, "CANCELLED", role);

  // An unpaid pay-first order has reached nobody yet — the customer may drop
  // it at any time; the 3-minute window applies once staff can see it.
  if (role === "customer" && order.status !== "AWAITING_PAYMENT" && order.cancelDeadline && new Date() > order.cancelDeadline) {
    const err = new Error("Cancellation window has passed");
    err.statusCode = 400;
    throw err;
  }

  const session = await req.db.startSession();
  let cancelledOrder;
  try {
    await session.withTransaction(async () => {
      order.status        = "CANCELLED";
      order.cancelledBy   = actor;
      order.cancelledAt   = new Date();
      order.cancelReason  = reason || "";
      order.statusHistory.push({
        status: "CANCELLED", changedBy: actor, changedAt: new Date(), note: order.cancelReason,
      });
      await order.save({ session });

      // If this order had already had stock deducted (i.e. it was CONFIRMED
      // or later), credit it back — reverseStockForOrder no-ops safely if it
      // was never deducted in the first place.
      await reverseStockForOrder({ models: req.models, order, actor, session });

      cancelledOrder = order;
    });
  } finally {
    session.endSession();
  }

  return cancelledOrder;
};

// ── Generic status transition (admin dropdown / future kitchen display) ───
/**
 * Any transition that ISN'T into CONFIRMED or CANCELLED (those have their
 * own dedicated, transactional functions above with extra guarantees).
 * Still fully validated + atomic via a conditional findOneAndUpdate.
 */
export const transitionOrderStatusTx = async ({ req, orderId, toStatus, note }) => {
  const { Order } = req.models;

  const current = await Order.findById(orderId);
  if (!current) {
    const err = new Error("Order not found");
    err.statusCode = 404;
    throw err;
  }

  // The real, first-time confirmation — the only path that creates the KOT
  // job and deducts stock — is routed through confirmOrderTx exactly as
  // before. An admin correcting a LATER order back to CONFIRMED (e.g.
  // PREPARING → CONFIRMED) is a plain status fix: that side-effecting work
  // already ran once and must not run again, so it falls through to the
  // generic flip below instead of re-entering confirmOrderTx.
  if (toStatus === "CONFIRMED" && current.status === "PENDING_CONFIRMATION") {
    return confirmOrderTx({ req, orderId });
  }
  // Starting preparation is where the KOT prints and stock is deducted —
  // always through sendToKitchenTx, whoever triggers it (chef "Start
  // preparing", waiter, admin — even an admin jumping straight from
  // "Awaiting confirmation", which accepts it first).
  if (toStatus === "PREPARING" && ["CONFIRMED", "PENDING_CONFIRMATION"].includes(current.status)) {
    const role = getRoleFromUser(req.user);
    if (current.status === "PENDING_CONFIRMATION") {
      assertValidTransition("PENDING_CONFIRMATION", "PREPARING", role); // admin override only
      await confirmOrderTx({ req, orderId });
      const again = await Order.findById(orderId).select("status");
      if (again?.status === "PREPARING") return { order: await Order.findById(orderId) }; // 0-min window already sent it
    }
    return sendToKitchenTx({ models: req.models, db: req.db, orderId, actor: buildActor(req.user), role });
  }
  if (toStatus === "CANCELLED") {
    const order = await cancelOrderTx({ req, orderId, reason: note });
    return { order };
  }

  // COMPLETED by a person = an admin's explicit "Complete" — PAID only, and it
  // settles the bill + clears the table (completeOrderByAdminTx). Waiters and
  // everyone else are refused by the state machine inside it.
  if (toStatus === "COMPLETED") {
    return completeOrderByAdminTx({ req, current, note });
  }

  const role = getRoleFromUser(req.user);
  assertValidTransition(current.status, toStatus, role);

  const actor = buildActor(req.user);
  const extraFields = {};
  if (toStatus === "PREPARING") { extraFields.preparedBy = actor; extraFields.preparingAt = new Date(); }
  if (toStatus === "READY")     { extraFields.readyBy    = actor; extraFields.readyAt     = new Date(); }
  if (toStatus === "DELIVERED") { extraFields.deliveredBy = actor; extraFields.deliveredAt = new Date(); }

  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: current.status },
    {
      $set:  { status: toStatus, ...extraFields },
      $push: { statusHistory: { status: toStatus, changedBy: actor, changedAt: new Date(), note: note || "" } },
    },
    { returnDocument: "after" }
  );

  if (!updated) {
    const err = new Error("Order status changed concurrently — please retry");
    err.statusCode = 409;
    throw err;
  }

  // DSH-04: "Served" (→ DELIVERED) on a bill that billing already settled
  // (e.g. a takeaway paid and settled at the counter) completes it now —
  // Completed = served AND settled, whichever happens last.
  if (toStatus === "DELIVERED" && effectiveBillStatus(updated) === "SETTLED") {
    const done = await completeServedSettledOrder({ models: req.models, orderId, actor });
    if (done.order) return done;
  }

  return { order: updated, closedTableSession: null, freedTable: null, suggestedEntry: null };
};

// ── Served + settled → COMPLETED (BIL-02 / DSH-04) ─────────────────────────
/**
 * The ONLY way an order becomes COMPLETED: it has been served (DELIVERED) and
 * its bill has been settled (billStatus SETTLED). Called by billingService
 * right after a settlement, and by transitionOrderStatusTx right after
 * "Served" on an already-settled bill. Atomic and conditional, so the two
 * racing each other complete it exactly once; a no-op (order: null) when the
 * order isn't both served and settled yet.
 *
 * The moment the LAST active order on a table's session completes, the
 * session closes itself (tableSessionService.closeTableSession still refuses
 * while any other order on it is non-terminal). The closed session, freed
 * table and waitlist suggestion are returned for the caller's realtime emits.
 */
export const completeServedSettledOrder = async ({ models, orderId, actor, now = new Date() }) => {
  const { Order } = models;
  assertValidTransition("DELIVERED", "COMPLETED", "system");
  const by = { ...(actor || SYSTEM_ACTOR) };
  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: "DELIVERED", billStatus: "SETTLED", paymentStatus: "PAID" },
    {
      $set:  { status: "COMPLETED", completedBy: by, completedAt: now },
      $push: { statusHistory: { status: "COMPLETED", changedBy: by, changedAt: now, note: "Bill settled" } },
    },
    { returnDocument: "after" },
  );
  if (!updated) return { order: null, closedTableSession: null, freedTable: null, suggestedEntry: null };
  return { order: updated, ...(await clearTableAfterCompletion({ models, order: updated, actor: by })) };
};

/**
 * The moment the LAST active order on a table's session completes, the
 * session closes itself (tableSessionService.closeTableSession still refuses
 * while any other order on it is non-terminal). → { closedTableSession,
 * freedTable, suggestedEntry } for the caller's realtime emits; never throws
 * (the completion has already committed).
 */
const clearTableAfterCompletion = async ({ models, order: updated, actor: by }) => {
  const { Order, TableSession, Table, WaitlistEntry } = models;
  let closedTableSession = null, freedTable = null, suggestedEntry = null;
  if (updated.tableSession && TableSession) {
    try {
      closedTableSession = await closeTableSession({ TableSession, Order, Table, sessionId: updated.tableSession, actor: by });
      freedTable = Table ? await Table.findById(closedTableSession.table) : null;
      if (freedTable && WaitlistEntry) suggestedEntry = await findNextMatch({ WaitlistEntry }, freedTable.seats);
    } catch (err) {
      // The completion already committed — a table that can't be freed yet
      // (another order still active, already closed) must not undo it.
      if (err.statusCode !== 400) console.error("Auto-clear table on order completion failed:", err);
      closedTableSession = null; freedTable = null; suggestedEntry = null;
    }
  }
  return { closedTableSession, freedTable, suggestedEntry };
};

/**
 * Admin "Complete" (clears the table). Allowed only when:
 *   • the caller is an admin, and the order is cooking / ready / served
 *     (orderStateMachine ADMIN_COMPLETE_FROM — a Placed order must go to the
 *     kitchen first so its KOT + stock deduction are never skipped), and
 *   • the order is PAID — checked here for a clear message AND inside the
 *     atomic update filter, so a payment undo racing this can't slip through.
 * The bill is settled in the same write (it is paid; Invoices and revenue
 * read billStatus), "served" is recorded if it wasn't, and the table session
 * closes when this was its last active order.
 */
export const completeOrderByAdminTx = async ({ req, current, note }) => {
  const { Order } = req.models;
  const role = getRoleFromUser(req.user);
  assertValidTransition(current.status, "COMPLETED", role);
  if (requiresPaidForTransition(current.status, "COMPLETED", role) && current.paymentStatus !== "PAID") {
    throw Object.assign(new Error("Mark this order Paid first — an unpaid order can't be completed"), {
      statusCode: 400, code: "PAYMENT_REQUIRED",
    });
  }

  const actor = buildActor(req.user);
  const now = new Date();
  const settleNow = effectiveBillStatus(current) !== "SETTLED";
  const updated = await Order.findOneAndUpdate(
    { _id: current._id, status: current.status, paymentStatus: "PAID" },
    {
      $set: {
        status: "COMPLETED", completedBy: actor, completedAt: now,
        ...(!current.deliveredAt && { deliveredBy: actor, deliveredAt: now }),
        ...(settleNow && { billStatus: "SETTLED", billSettledAt: now, billSettledBy: actor }),
      },
      $push: { statusHistory: { status: "COMPLETED", changedBy: actor, changedAt: now, note: note || "Completed by admin" } },
    },
    { returnDocument: "after" },
  );
  if (!updated) {
    const fresh = await Order.findById(current._id).select("status paymentStatus").lean();
    const err = fresh && fresh.status === current.status && fresh.paymentStatus !== "PAID"
      ? Object.assign(new Error("Mark this order Paid first — an unpaid order can't be completed"), { code: "PAYMENT_REQUIRED" })
      : new Error("Order changed a moment ago — refresh and try again");
    err.statusCode = fresh && fresh.status === current.status ? 400 : 409;
    throw err;
  }
  return { order: updated, ...(await clearTableAfterCompletion({ models: req.models, order: updated, actor })) };
};

// ── Ownership check for read access ───────────────────────────────────────
export const assertCanViewOrder = (req, order) => {
  const role = getRoleFromUser(req.user);
  const isStaff = isStaffRole(role);
  if (isStaff) return;

  if (req.user) {
    // order.user may be a raw ObjectId or a populated sub-document
    // (e.g. getOrderById populates "user name phone email") — handle both.
    const orderOwnerId = order.user?._id ?? order.user;
    if (!orderOwnerId || String(orderOwnerId) !== String(req.user._id)) {
      const err = new Error("Not authorized to view this order");
      err.statusCode = 403;
      throw err;
    }
    return;
  }

  // No login: the signed, order-scoped guest token is REQUIRED (it used to be
  // a soft check enforced only when a token was sent — so anyone holding an
  // order _id got the full order with the customer's name, phone and email).
  // No token → 401 (log in); a wrong/expired/other-order token → 403.
  const token = req.headers?.["x-guest-order-token"];
  if (!token) {
    const err = new Error("Please log in to view this order");
    err.statusCode = 401;
    err.code = "ORDER_LOGIN_REQUIRED";
    throw err;
  }
  if (!verifyGuestOrderToken(token, order._id)) {
    const err = new Error("Not authorized to view this order");
    err.statusCode = 403;
    throw err;
  }
};

/**
 * The PhonePe return page's status poll (GET /api/payments/phonepe/status/:id)
 * returns only payment state + order number + total — no customer data. So on
 * top of everything assertCanViewOrder accepts, it also accepts the short-lived
 * payment-return token from the redirect URL (header x-payment-return-token):
 * a customer who comes back without their login can still see whether the
 * payment went through. Nothing else accepts that token.
 */
export const assertCanViewPaymentStatus = (req, order) => {
  try {
    assertCanViewOrder(req, order);
  } catch (err) {
    if (!req.user && verifyPaymentReturnToken(req.headers?.["x-payment-return-token"], order._id)) return;
    throw err;
  }
};

export { buildActor };

// ── Pay-first orders (utils/paymentMode.js) ────────────────────────────────

/**
 * A pay-first order's payment was verified (paymentStatus PAID, set only by
 * paymentService.applyPhonePeResult on a checksum-verified success): move it
 * AWAITING_PAYMENT → PENDING_CONFIRMATION so staff see it, and only now let
 * it join the table's session. Atomic on status, so the PhonePe callback, the
 * customer's status poll and the expiry tick racing each other promote it
 * exactly once. Returns { order, promoted } — callers emit order:new only
 * when promoted is true.
 */
export const promotePaidOrder = async ({ models, orderId, now = new Date() }) => {
  const { Order, Table, TableSession } = models;
  const current = await Order.findOne({ _id: orderId, status: "AWAITING_PAYMENT", paymentStatus: "PAID" });
  if (!current) return { order: await Order.findById(orderId), promoted: false };
  assertValidTransition("AWAITING_PAYMENT", "PENDING_CONFIRMATION", "system");

  let tableSessionId = null;
  if (current.orderType === "DINE_IN" && current.tableNo) {
    const tableDoc = await Table.findOne({ tableNo: Number(current.tableNo) });
    if (tableDoc && tableDoc.status === "Active") {
      const session = await findOrOpenTableSession({
        TableSession, Table, table: tableDoc, actor: buildActor(null, current.guestName),
      });
      tableSessionId = session._id;
    }
  }

  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: "AWAITING_PAYMENT" },
    {
      $set: {
        status: "PENDING_CONFIRMATION",
        tableSession: tableSessionId,
        paymentDeadline: null,
        // Now it waits for a waiter/admin to accept it, like any customer order.
        cancelDeadline: null,
      },
      $push: { statusHistory: { status: "PENDING_CONFIRMATION", changedBy: SYSTEM_ACTOR, changedAt: now, note: "Paid online" } },
    },
    { returnDocument: "after" },
  );
  if (!updated) return { order: await Order.findById(orderId), promoted: false };
  if (tableSessionId) {
    await TableSession.findByIdAndUpdate(tableSessionId, { $addToSet: { orders: updated._id } });
  }
  return { order: updated, promoted: true };
};

/**
 * Cancels pay-first orders still unpaid after their paymentDeadline. No stock
 * was deducted and no table session joined, so this is a plain atomic status
 * flip. `beforeCancel(order)` (optional) lets the caller do a last live
 * gateway check first; if the order turns out PAID it is left alone (the
 * caller promotes it) instead of being cancelled. `skip(order)` (optional)
 * defers an order to a later tick (e.g. a payment attempt still in flight).
 * Returns the cancelled orders (for realtime emits).
 */
export const expireUnpaidOrders = async ({ models, now = new Date(), beforeCancel = null, skip = null, limit = 50 }) => {
  const { Order } = models;
  const due = await Order.find({ status: "AWAITING_PAYMENT", paymentDeadline: { $lte: now } }).limit(limit);
  const cancelled = [];
  for (const order of due) {
    if (skip?.(order)) continue;
    if (beforeCancel) {
      try { await beforeCancel(order); } catch (err) { console.error(`pay-first recheck ${order._id} failed:`, err.message); }
    }
    assertValidTransition("AWAITING_PAYMENT", "CANCELLED", "system");
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: "AWAITING_PAYMENT", paymentStatus: { $ne: "PAID" } },
      {
        $set: {
          status: "CANCELLED", cancelledBy: SYSTEM_ACTOR, cancelledAt: now,
          cancelReason: "Not paid in time", paymentDeadline: null,
        },
        $push: { statusHistory: { status: "CANCELLED", changedBy: SYSTEM_ACTOR, changedAt: now, note: "Not paid in time" } },
      },
      { returnDocument: "after" },
    );
    if (updated) cancelled.push(updated);
  }
  return cancelled;
};
