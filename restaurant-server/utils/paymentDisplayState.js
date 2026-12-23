// utils/paymentDisplayState.js
// ─────────────────────────────────────────────────────────────────────────────
// ONE canonical, customer/admin-facing payment state, derived (never stored)
// from the order + its refunds. The stored fields keep their own meanings:
//   order.paymentStatus   PENDING_VERIFICATION | PAID | FAILED      (money received?)
//   order.payment.state   gateway attempt lifecycle                  (latest attempt)
//   order.paymentRecon    LATE_PAYMENT / DUPLICATE_PAYMENT / AMOUNT_MISMATCH
//   PaymentRefund.state   REQUESTED | PENDING | COMPLETED | FAILED
// Pure — no DB, no clock except the injectable `now`.
// ─────────────────────────────────────────────────────────────────────────────

export const PAYMENT_DISPLAY_STATES = Object.freeze([
  "AWAITING_PAYMENT", "PENDING", "PAID", "FAILED", "EXPIRED", "CANCELLED",
  "REFUND_PENDING", "REFUNDED", "LATE_PAYMENT", "DUPLICATE_PAYMENT",
  "AMOUNT_MISMATCH", // money taken for a different amount — a person must review
]);

export const NOT_PAID_IN_TIME = "Not paid in time"; // orderService.expireUnpaidOrders cancelReason

/**
 * @param {object} order   Order doc / plain object
 * @param {Array}  refunds PaymentRefund rows for the order ([] if unknown)
 * @returns {string} one of PAYMENT_DISPLAY_STATES
 */
export const paymentDisplayState = (order, refunds = [], now = new Date()) => {
  if (!order) return "PENDING";
  const live = (refunds || []).filter((r) => r && r.state !== "FAILED");
  if (live.some((r) => r.state === "COMPLETED")) return "REFUNDED";
  if (live.some((r) => r.state === "REQUESTED" || r.state === "PENDING")) return "REFUND_PENDING";

  const recon = order.paymentRecon || {};
  if (recon.reason && recon.status !== "RESOLVED") {
    if (recon.status === "REFUNDED") return "REFUNDED";
    if (recon.status === "REFUND_REQUESTED") return "REFUND_PENDING";
    if (recon.reason === "LATE_PAYMENT") return "LATE_PAYMENT";
    if (recon.reason === "DUPLICATE_PAYMENT") return "DUPLICATE_PAYMENT";
    if (recon.reason === "AMOUNT_MISMATCH") return "AMOUNT_MISMATCH";
  }

  if (order.paymentStatus === "PAID") return "PAID";

  if (order.status === "CANCELLED") {
    return order.cancelReason === NOT_PAID_IN_TIME ? "EXPIRED" : "CANCELLED";
  }

  const gw = order.payment?.state;
  if (gw === "AMOUNT_MISMATCH") return "AMOUNT_MISMATCH";
  if (order.status === "AWAITING_PAYMENT") {
    if (order.paymentDeadline && new Date(order.paymentDeadline) <= now) return "EXPIRED";
    if (gw === "PENDING") return "PENDING";
    if (gw === "FAILED") return "FAILED";
    return "AWAITING_PAYMENT";
  }
  if (order.paymentStatus === "FAILED" || gw === "FAILED") return "FAILED";
  return "PENDING";
};

// A pending attempt blocks a new one for this long (the customer is probably still
// on PhonePe's page). Afterwards a retry is allowed: any attempt that later succeeds
// is recorded by the reconciliation safeguards (DUPLICATE_PAYMENT → refund review).
export const PENDING_RETRY_AFTER_MS = 2 * 60 * 1000;

/**
 * May the customer start (another) online payment for this order right now?
 * Same order, new attempt — never a new payable order. Not once paid /
 * cancelled / past the deadline / flagged for review, and not while the latest
 * attempt is young and still pending.
 */
export const canRetryOnlinePayment = (order, { now = new Date(), attemptAgeMs = Infinity } = {}) => {
  if (!order || order.paymentMethod !== "Online") return false;
  if (order.paymentStatus === "PAID" || order.status === "CANCELLED") return false;
  if (order.paymentRecon?.reason && order.paymentRecon.status !== "RESOLVED") return false;
  if (order.paymentDeadline && new Date(order.paymentDeadline) <= now) return false;
  const gw = order.payment?.state;
  if (gw === "SUCCESS" || gw === "AMOUNT_MISMATCH") return false;
  if (gw === "PENDING" && attemptAgeMs < PENDING_RETRY_AFTER_MS) return false;
  return true;
};
