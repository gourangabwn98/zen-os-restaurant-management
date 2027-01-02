// utils/guestOrderToken.js
// ─────────────────────────────────────────────────────────────────────────────
// Guest customers don't log in, so there's no `req.user` to check ownership
// against. Instead, when a guest places an order we hand back a short-lived,
// order-scoped JWT. The client can present it later (header
// `x-guest-order-token`) to prove it is the same guest who placed that
// specific order — without needing any account system.
//
// Enforced: an unauthenticated request must present this token to read the
// order (orderService.assertCanViewOrder). It used to be a soft check, which
// let anyone holding an order _id read the full order with the customer's
// name, phone and email (docs/performance-audit/14).
//
// A second, narrower credential is the PAYMENT-RETURN token below: it only
// unlocks the PII-free payment-status response, for a customer who comes back
// from PhonePe without their login (expired session, other browser/webview).
// ─────────────────────────────────────────────────────────────────────────────

import jwt from "jsonwebtoken";
import crypto from "node:crypto";

const PURPOSE = "guest-order-access";

export const signGuestOrderToken = (orderId) =>
  jwt.sign({ orderId: String(orderId), purpose: PURPOSE }, process.env.JWT_SECRET, {
    expiresIn: "12h",
  });

/** Returns true only if the token is valid AND scoped to this exact order. */
export const verifyGuestOrderToken = (token, orderId) => {
  if (!token) return false;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded.purpose === PURPOSE && String(decoded.orderId) === String(orderId);
  } catch {
    return false;
  }
};

// ── Payment-return token ─────────────────────────────────────────────────────
// Appended to the PhonePe redirect URL (…/order/:id?payment=phonepe&rt=…).
// Compact (≈45 chars, the gateway URL stays short): "<exp base36>.<HMAC>",
// HMAC-SHA256 over "payment-return:<orderId>:<exp>" with a key derived from
// JWT_SECRET, so it can't be confused with a login or guest JWT. Valid for one
// order and PAYMENT_RETURN_TTL_MS only. It grants NOTHING but the restricted
// GET /api/payments/phonepe/status/:orderId answer (no customer data).
export const PAYMENT_RETURN_TTL_MS = 2 * 60 * 60 * 1000;
const returnKey = () => crypto.createHmac("sha256", String(process.env.JWT_SECRET || "")).update("zen-payment-return-v1").digest();
const returnMac = (orderId, exp) => crypto.createHmac("sha256", returnKey()).update(`payment-return:${String(orderId)}:${exp}`).digest("base64url");

export const signPaymentReturnToken = (orderId, now = Date.now()) => {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set");
  const exp = Math.floor((now + PAYMENT_RETURN_TTL_MS) / 1000);
  return `${exp.toString(36)}.${returnMac(orderId, exp)}`;
};

/** True only for an unexpired token minted for exactly this order. Constant-time compare. */
export const verifyPaymentReturnToken = (token, orderId, now = Date.now()) => {
  if (!token || typeof token !== "string" || !process.env.JWT_SECRET || token.length > 100) return false;
  const [expPart, mac] = token.split(".");
  const exp = parseInt(expPart, 36);
  if (!Number.isFinite(exp) || !mac || exp * 1000 <= now) return false;
  const want = Buffer.from(returnMac(orderId, exp));
  const got = Buffer.from(mac);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
};
