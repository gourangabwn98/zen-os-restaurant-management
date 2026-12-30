// controllers/profileController.js
import cloudinary  from "../config/cloudinary.js";
import streamifier from "streamifier";
import { isPhonePeConfigured, phonePeConfigStatus } from "../services/paymentService.js";
import { PAYMENT_MODES, effectivePaymentMode, paymentOptions } from "../utils/paymentMode.js";
import { deliveryPaymentOptions } from "../utils/delivery.js";
import { effectiveServices } from "../utils/serviceToggles.js";
import { emitMenuUpdated } from "../sockets/socket.js";

const uploadToCloudinary = (buffer, folder = "restaurant", size = 400) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, allowed_formats: ["jpg","jpeg","png","webp","avif"],
        transformation: [{ width: size, height: size, crop: "limit", quality: "auto" }] },
      (error, result) => { if (error) return reject(error); resolve(result.secure_url); }
    );
    streamifier.createReadStream(buffer).pipe(stream);
  });

// Public payment fields (customer app) — derived from the saved mode + the live
// gateway config on every read, so a customer always sees the latest rules.
export const paymentView = (profile) => {
  const phonePeEnabled = isPhonePeConfigured();
  const opt = paymentOptions({ mode: profile?.paymentMode, phonePeEnabled });
  return {
    phonePeEnabled,
    paymentMode: opt.mode,
    // Kept for older clients: the configured mode (no longer rewritten to CASH).
    effectivePaymentMode: effectivePaymentMode(profile?.paymentMode),
    paymentOptions: opt,
  };
};

export const getRestaurantProfile = async (req, res) => {
  try {
    const { RestaurantProfile } = req.models;
    const profile = await RestaurantProfile.findOne();
    if (!profile) return res.status(404).json({ message: "Profile not found" });
    const phonePeEnabled = isPhonePeConfigured();
    const isAdminish = ["admin", "manager"].includes(req.user?.role);
    res.set("Cache-Control", "no-store");
    res.json({
      data: {
        ...profile.toObject(),
        ...paymentView(profile),
        // Home delivery's own methods (COD default) — the cart shows only these.
        deliveryPayment: deliveryPaymentOptions({ profile, phonePeEnabled }),
        // Which env variables are missing — admins only (names, never values).
        ...(isAdminish ? { phonePeStatus: phonePeConfigStatus() } : {}),
      },
    });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

export const updateRestaurantProfile = async (req, res) => {
  try {
    // Delivery settings (capacity, payment methods …) are changed only through
    // their validated endpoint (PATCH /api/delivery/admin/settings) — a Profile
    // save that sends back a stale copy must never overwrite them.
    if (req.body && typeof req.body === "object") delete req.body.delivery;
    const { RestaurantProfile } = req.models;
    if (req.body.paymentMode !== undefined) {
      if (!PAYMENT_MODES.includes(req.body.paymentMode)) {
        return res.status(400).json({ message: `paymentMode must be one of: ${PAYMENT_MODES.join(", ")}` });
      }
      // Pay-first needs a gateway that confirms payments automatically.
      if (req.body.paymentMode === "ONLINE" && !isPhonePeConfigured()) {
        return res.status(409).json({
          code: "PHONEPE_NOT_CONFIGURED",
          message: "\"Online only\" needs PhonePe configured on the server — customers could not order. Fix the PhonePe settings first, or choose Cash or Both.",
          problems: phonePeConfigStatus().problems,
        });
      }
    }
    if (req.body.editWindowMinutes !== undefined) {
      const m = Number(req.body.editWindowMinutes);
      if (!Number.isInteger(m) || m < 0 || m > 15) {
        return res.status(400).json({ message: "Edit window must be a whole number of minutes from 0 to 15" });
      }
      req.body.editWindowMinutes = m;
    }
    // KH-11: AC Room service charge per guest (₹). Only future bills use a new
    // value — a printed bill keeps the rate it was printed with.
    if (req.body.acServiceChargePerGuest !== undefined) {
      const r = Number(req.body.acServiceChargePerGuest);
      if (!Number.isFinite(r) || r < 0 || r > 10000) {
        return res.status(400).json({ message: "AC Room service charge per guest must be from ₹0 to ₹10000" });
      }
      req.body.acServiceChargePerGuest = Math.round(r * 100) / 100;
    }
    // SET-01: service toggles are booleans, merged onto what's saved so a
    // partial update can never silently switch another service off.
    if (req.body.services !== undefined) {
      const svc = req.body.services;
      if (!svc || typeof svc !== "object" || Array.isArray(svc)) {
        return res.status(400).json({ message: "services must be { dineIn, takeAway, delivery }" });
      }
      const clean = {};
      for (const k of ["dineIn", "takeAway", "delivery"]) {
        if (svc[k] === undefined) continue;
        if (typeof svc[k] !== "boolean") return res.status(400).json({ message: `services.${k} must be true or false` });
        clean[k] = svc[k];
      }
      const current = await RestaurantProfile.findOne().select("services").lean();
      req.body.services = { ...effectiveServices(current), ...clean };
    }
    let profile = await RestaurantProfile.findOne();
    if (!profile) {
      profile = await RestaurantProfile.create({ restaurantName: req.body.restaurantName || "Restaurant", ...req.body });
    } else {
      Object.assign(profile, req.body);
      await profile.save();
    }
    // Open customer apps re-read the profile + menu (SET-01: a switched-off
    // service disappears without a reload). The event carries no data.
    if (req.body.services !== undefined) emitMenuUpdated(req.tenantKey);
    const warnings = [];
    if (profile.paymentMode === "BOTH" && !isPhonePeConfigured()) {
      warnings.push("PhonePe is not configured, so customers will only see Cash until it is set up.");
    }
    res.json({ success: true, data: { ...profile.toObject(), ...paymentView(profile), phonePeStatus: phonePeConfigStatus() }, warnings });
  } catch (err) { res.status(400).json({ message: err.message }); }
};

// POST /api/admin/restaurant/payment-qr — multipart field "paymentQr".
// Larger size limit than the logo so the QR's modules stay scannable.
export const uploadPaymentQr = async (req, res) => {
  try {
    const { RestaurantProfile } = req.models;
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const url = await uploadToCloudinary(req.file.buffer, "adda-payment-qr", 1000);
    const profile = await RestaurantProfile.findOneAndUpdate({}, { paymentQr: url }, { returnDocument: "after", upsert: true });
    res.json({ success: true, paymentQr: url, data: profile });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

// DELETE /api/admin/restaurant/payment-qr
export const removePaymentQr = async (req, res) => {
  try {
    const { RestaurantProfile } = req.models;
    const profile = await RestaurantProfile.findOneAndUpdate({}, { paymentQr: "" }, { returnDocument: "after" });
    res.json({ success: true, data: profile });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

export const uploadRestaurantLogo = async (req, res) => {
  try {
    const { RestaurantProfile } = req.models;
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const url = await uploadToCloudinary(req.file.buffer, "adda-logos");
    const profile = await RestaurantProfile.findOneAndUpdate({}, { logo: url }, { returnDocument: "after", upsert: true });
    res.json({ success: true, logo: url, data: profile });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

// ── Printers (reference list on RestaurantProfile.printerIps) ────────────────
// POST   /admin/restaurant/printer       { ip, name, active }
// PATCH  /admin/restaurant/printer/:id   { ip?, name?, active? }
// DELETE /admin/restaurant/printer/:id
import { parsePrinterInput, isValidIpv4 } from "../utils/printerIps.js";

const printerReply = (res, profile, status = 200) =>
  res.status(status).json({ success: true, data: { printerIps: profile.printerIps } });
const fail = (res, err) => res.status(err.statusCode || 500).json({ success: false, message: err.message });

export const addRestaurantPrinter = async (req, res) => {
  try {
    const { RestaurantProfile } = req.models;
    const p = parsePrinterInput(req.body);
    const profile = await RestaurantProfile.findOne();
    if (!profile) return res.status(404).json({ success: false, message: "Profile not found" });
    if (profile.printerIps.some((x) => x.ip === p.ip)) {
      return res.status(409).json({ success: false, message: `A printer with IP ${p.ip} already exists` });
    }
    profile.printerIps.push(p);
    await profile.save();
    printerReply(res, profile, 201);
  } catch (err) { fail(res, err); }
};

export const updateRestaurantPrinter = async (req, res) => {
  try {
    const { RestaurantProfile } = req.models;
    const profile = await RestaurantProfile.findOne();
    const printer = profile?.printerIps.id(req.params.id);
    if (!printer) return res.status(404).json({ success: false, message: "Printer not found" });
    const b = req.body || {};
    if (b.ip !== undefined) {
      const ip = String(b.ip).trim();
      if (!isValidIpv4(ip)) return res.status(400).json({ success: false, message: "Enter a valid IPv4 address" });
      if (profile.printerIps.some((x) => x.ip === ip && String(x._id) !== String(printer._id))) {
        return res.status(409).json({ success: false, message: `A printer with IP ${ip} already exists` });
      }
      printer.ip = ip;
    }
    if (b.name !== undefined) printer.name = String(b.name).trim().slice(0, 60) || "Printer";
    if (b.active !== undefined) printer.active = b.active === true;
    await profile.save();
    printerReply(res, profile);
  } catch (err) { fail(res, err); }
};

export const deleteRestaurantPrinter = async (req, res) => {
  try {
    const { RestaurantProfile } = req.models;
    const profile = await RestaurantProfile.findOne();
    const printer = profile?.printerIps.id(req.params.id);
    if (!printer) return res.status(404).json({ success: false, message: "Printer not found" });
    printer.deleteOne();
    await profile.save();
    printerReply(res, profile);
  } catch (err) { fail(res, err); }
};
