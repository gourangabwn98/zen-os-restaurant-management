// services/paymentReconService.js
// ─────────────────────────────────────────────────────────────────────────────
// Everything that happens AFTER a PhonePe attempt exists and nobody has heard
// the outcome yet, or the outcome needs a person:
//   • runPaymentReconTick   — background re-check of every PENDING attempt (pay-first
//                             or not) with exponential back-off and a retry limit
//   • recheckOrderPayments  — Admin/Manager "Re-check with PhonePe"
//   • requestRefund / refreshRefund / handleRefundNotification — refund workflow
//   • resolveReview         — Admin closes a flagged order with a written note
//
// Rules kept from paymentService.js: the outcome of any payment/refund comes from
// PhonePe's status API (never a webhook body, never the browser); every state
// change is an atomic conditional update; nothing here moves an order's STATUS
// (a CANCELLED order stays CANCELLED, nothing is ever sent to the kitchen).
// ─────────────────────────────────────────────────────────────────────────────

import { paymentDisplayState } from "../utils/paymentDisplayState.js";
import crypto from "node:crypto";
import {
  isPhonePeConfigured, fetchPhonePeStatus, applyPhonePeResult, flagRecon,
  initiatePhonePeRefund, fetchPhonePeRefundStatus, findOrderByAttemptId,
  reconDelayMs, nextReconDelayMs, maxReconChecks, reconWindowExpired, MIN_PAYMENT_PAISE, RECON_MAX_CHECKS,
} from "./paymentService.js";
import { afterPaymentApplied } from "./payFirstService.js";

const err = (message, statusCode, extra = {}) => Object.assign(new Error(message), { statusCode, ...extra });
const FINAL_ATTEMPT = ["SUCCESS", "AMOUNT_MISMATCH"];
const LIVE_REFUND = ["REQUESTED", "PENDING", "COMPLETED"];

// Older orders carry only Order.payment; give the current attempt a row too.
export const ensureCurrentAttemptRow = async (models, order) => {
  const p = order?.payment;
  if (!models.PaymentAttempt || !p?.merchantTransactionId) return;
  await models.PaymentAttempt.updateOne(
    { merchantTransactionId: p.merchantTransactionId },
    { $setOnInsert: {
      order: order._id, provider: "PHONEPE", amount: Number(p.amount) || 0,
      state: p.state === "CREATED" ? "PENDING" : (p.state || "PENDING"),
      phonepeTransactionId: p.phonepeTransactionId || "", nextCheckAt: new Date(), checkCount: 0,
      paidAmount: p.state === "SUCCESS" ? Number(p.amount) || 0 : 0,
      role: p.paidAttemptId === p.merchantTransactionId ? (order.status === "CANCELLED" ? "LATE" : "PRIMARY") : "",
    } },
    { upsert: true },
  );
};

// ── Admin re-check ──────────────────────────────────────────────────────────
/**
 * Ask PhonePe about every unfinished attempt of one order and apply what it says.
 * Used by Admin/Manager only (route guard); `actor` is recorded on each attempt.
 * Returns { order, attempts: [{ id, before, after, error? }] }.
 */
export const recheckOrderPayments = async ({ models, orderId, actor }) => {
  if (!isPhonePeConfigured()) throw err("PhonePe is not configured", 503);
  const order = await models.Order.findById(orderId);
  if (!order) throw err("Order not found", 404);
  await ensureCurrentAttemptRow(models, order);
  const rows = await models.PaymentAttempt.find({ order: orderId }).sort({ createdAt: 1 });
  const todo = rows.filter((a) => !FINAL_ATTEMPT.includes(a.state) && a.state !== "FAILED" || a.state === "EXPIRED");
  if (!todo.length) throw err("No unfinished PhonePe payment to re-check on this order", 409);

  const out = [];
  let changedAny = false;
  for (const a of todo) {
    try {
      const result = await fetchPhonePeStatus({ order, merchantTransactionId: a.merchantTransactionId });
      const r = await applyPhonePeResult({ models, orderId, merchantTransactionId: a.merchantTransactionId, result, actor });
      changedAny = changedAny || r.changed;
      const after = await models.PaymentAttempt.findOne({ merchantTransactionId: a.merchantTransactionId });
      out.push({ id: a.merchantTransactionId, before: a.state, after: after?.state || a.state });
    } catch (e) {
      out.push({ id: a.merchantTransactionId, before: a.state, after: a.state, error: e.message });
    }
  }
  const fresh = await models.Order.findById(orderId);
  return { order: fresh, attempts: out, changed: changedAny };
};

// ── Background reconciliation ───────────────────────────────────────────────
/**
 * One pass: due PENDING attempts (any order, pay-first or not) and open refunds.
 * Each is CLAIMED with an atomic conditional update that moves nextCheckAt forward
 * (exponential back-off) and bumps checkCount — so two server instances, or two
 * ticks, never check the same attempt at once, and no attempt is polled more than
 * long enough (V1: 12 checks; V2: PhonePe's polling schedule until the order expires + 5 min), then it
 * is EXPIRED and left to the Admin re-check.
 */
export const runPaymentReconTick = async ({ models, now = new Date(), limit = 25, onChanged, onPromoted } = {}) => {
  const stats = { checked: 0, changed: 0, errors: 0, expired: 0, refundsChecked: 0 };
  const { PaymentAttempt, PaymentRefund } = models;
  if (!PaymentAttempt || !isPhonePeConfigured()) return stats;

  const cap = maxReconChecks();
  const due = await PaymentAttempt.find({
    state: "PENDING", nextCheckAt: { $lte: now }, checkCount: { $lt: cap },
  }).sort({ nextCheckAt: 1 }).limit(limit);

  for (const a of due) {
    const ageMs = now.getTime() - new Date(a.createdAt || now).getTime();
    const claimed = await PaymentAttempt.findOneAndUpdate(
      { _id: a._id, state: "PENDING", nextCheckAt: { $lte: now }, checkCount: { $lt: cap } },
      { $set: { nextCheckAt: new Date(now.getTime() + nextReconDelayMs({ checkCount: a.checkCount || 0, ageMs })), lastCheckedAt: now }, $inc: { checkCount: 1 } },
      { returnDocument: "after" },
    );
    if (!claimed) continue;                          // another instance has it
    stats.checked++;
    try {
      const order = await models.Order.findById(claimed.order);
      if (!order) { await PaymentAttempt.updateOne({ _id: claimed._id }, { $set: { state: "EXPIRED", nextCheckAt: null } }); continue; }
      const result = await fetchPhonePeStatus({ order, merchantTransactionId: claimed.merchantTransactionId });
      const r = await applyPhonePeResult({
        models, orderId: order._id, merchantTransactionId: claimed.merchantTransactionId, result,
      });
      if (r.changed) {
        stats.changed++;
        onChanged?.(r.order);
        const after = await afterPaymentApplied({ models, order: r.order });
        if (after.promoted) onPromoted?.(after.order);
      }
    } catch (e) {
      stats.errors++;                                // PhonePe down / timeout: back-off already advanced
      console.error(`payment recon: attempt ${claimed.merchantTransactionId} check failed: ${e.message}`);
    }
    if (reconWindowExpired({ checkCount: claimed.checkCount, ageMs })) {
      const exp = await PaymentAttempt.updateOne({ _id: claimed._id, state: "PENDING" }, { $set: { state: "EXPIRED", nextCheckAt: null } });
      if (exp.modifiedCount) stats.expired++;
    }
  }

  if (PaymentRefund) {
    const refunds = await PaymentRefund.find({
      state: { $in: ["REQUESTED", "PENDING"] }, nextCheckAt: { $lte: now }, checkCount: { $lt: RECON_MAX_CHECKS },
    }).limit(10);
    for (const rf of refunds) {
      const claimed = await PaymentRefund.findOneAndUpdate(
        { _id: rf._id, state: { $in: ["REQUESTED", "PENDING"] }, nextCheckAt: { $lte: now } },
        { $set: { nextCheckAt: new Date(now.getTime() + reconDelayMs(rf.checkCount || 0)) }, $inc: { checkCount: 1 } },
        { returnDocument: "after" },
      );
      if (!claimed) continue;
      stats.refundsChecked++;
      try { await refreshRefund({ models, merchantRefundId: claimed.merchantRefundId }); }
      catch (e) { stats.errors++; console.error(`payment recon: refund ${claimed.merchantRefundId} check failed: ${e.message}`); }
    }
  }
  return stats;
};

// ── Refunds ─────────────────────────────────────────────────────────────────
/**
 * Can this attempt be refunded? Pure. A payment that legitimately settled a LIVE
 * order is NOT refundable here (cancel the order first); late, duplicate and
 * wrong-amount payments are.
 */
export const refundEligibility = ({ order, attempt }) => {
  if (!attempt) return { ok: false, reason: "Payment attempt not found" };
  if (!["SUCCESS", "AMOUNT_MISMATCH"].includes(attempt.state)) return { ok: false, reason: "Only a verified successful payment can be refunded" };
  const amount = attempt.state === "SUCCESS" ? Number(attempt.amount) : Number(attempt.paidAmount);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: "The amount PhonePe took is not known" };
  if (amount < MIN_PAYMENT_PAISE) return { ok: false, reason: "PhonePe cannot refund less than ₹1" };
  const settlesOrder = order?.payment?.paidAttemptId === attempt.merchantTransactionId || attempt.role === "PRIMARY";
  if (settlesOrder && order?.status !== "CANCELLED") {
    return { ok: false, reason: "This payment settles a live order — cancel the order before refunding it" };
  }
  return { ok: true, reason: "", amount };
};

// Atomic, monotonic refund state change. COMPLETED/FAILED are final.
export const applyRefundState = async ({ models, merchantRefundId, state, amount = null }) => {
  const { PaymentRefund, Order } = models;
  const from = state === "PENDING" ? ["REQUESTED"] : ["REQUESTED", "PENDING"];
  if (!["PENDING", "COMPLETED", "FAILED"].includes(state)) return { refund: await PaymentRefund.findOne({ merchantRefundId }), changed: false };
  const set = { state, lastCheckedAt: new Date() };
  if (state === "FAILED") set.activeKey = null;                     // frees the attempt for a new refund id
  if (state === "COMPLETED" && Number.isFinite(Number(amount)) && Number(amount) > 0) set.amount = Number(amount);
  const refund = await PaymentRefund.findOneAndUpdate({ merchantRefundId, state: { $in: from } }, { $set: set }, { returnDocument: "after" });
  if (!refund) return { refund: await PaymentRefund.findOne({ merchantRefundId }), changed: false };
  if (state === "COMPLETED") {
    await Order.updateOne({ _id: refund.order, "paymentRecon.status": { $in: ["OPEN", "REFUND_REQUESTED"] } },
      { $set: { "paymentRecon.status": "REFUNDED" } });
  } else if (state === "FAILED") {
    await Order.updateOne({ _id: refund.order, "paymentRecon.status": "REFUND_REQUESTED" }, { $set: { "paymentRecon.status": "OPEN" } });
  }
  return { refund, changed: true };
};

/** Ask PhonePe for the refund's real state and record it. */
export const refreshRefund = async ({ models, merchantRefundId }) => {
  const rf = await models.PaymentRefund.findOne({ merchantRefundId });
  if (!rf) throw err("Refund not found", 404);
  const status = await fetchPhonePeRefundStatus(merchantRefundId, { expectedOriginal: rf.attemptId });
  await models.PaymentRefund.updateOne({ merchantRefundId }, { $set: { lastCheckedAt: new Date() } });
  // An Admin refund is always the full verified amount: PhonePe reporting a different amount as
  // COMPLETED is not recorded as done — it stays in progress for a person to look at.
  if (rf.source === "ADMIN" && status.state === "COMPLETED" && status.amount != null && Number(status.amount) !== Number(rf.amount)) {
    console.error(`⚠️ refund ${merchantRefundId}: PhonePe reports ${status.amount} paise, expected ${rf.amount} — NOT marked completed; needs review`);
    return { refund: rf, changed: false, amountMismatch: true };
  }
  return applyRefundState({ models, merchantRefundId, state: status.state, amount: status.amount });
};

/**
 * Admin starts a FULL refund of one successful attempt. Duplicate protection is a
 * unique index (one live refund per attempt) — a second request, a double click or
 * a retry gets 409 instead of a second payout. No money moves without this call.
 */
export const requestRefund = async ({ models, orderId, attemptId, reason, actor, callbackUrl }) => {
  const { Order, PaymentAttempt, PaymentRefund } = models;
  const note = String(reason || "").trim();
  if (note.length < 5) throw err("A reason (at least 5 characters) is required", 400);
  if (!isPhonePeConfigured()) throw err("PhonePe is not configured", 503);

  const order = await Order.findById(orderId);
  if (!order) throw err("Order not found", 404);
  await ensureCurrentAttemptRow(models, order);
  const attempt = await PaymentAttempt.findOne({ merchantTransactionId: String(attemptId || ""), order: orderId });
  const elig = refundEligibility({ order, attempt });
  if (!elig.ok) throw err(elig.reason, 409);

  const merchantRefundId = `R${String(order._id).slice(-12)}${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`;
  let refund;
  try {
    refund = await PaymentRefund.create({
      order: order._id, attemptId: attempt.merchantTransactionId, merchantRefundId, amount: elig.amount,
      state: "REQUESTED", activeKey: attempt.merchantTransactionId, source: "ADMIN", reason: note, requestedBy: actor, checkCount: 0,
      nextCheckAt: new Date(Date.now() + reconDelayMs(0)),
    });
  } catch (e) {
    if (e?.code === 11000) {
      const existing = await PaymentRefund.findOne({ activeKey: attempt.merchantTransactionId });
      throw err("A refund for this payment was already requested", 409, { refund: existing || null });
    }
    throw e;
  }
  await Order.updateOne({ _id: order._id, "paymentRecon.status": "OPEN" }, { $set: { "paymentRecon.status": "REFUND_REQUESTED" } });

  try {
    await initiatePhonePeRefund({ merchantTransactionId: attempt.merchantTransactionId, merchantRefundId, amount: elig.amount, callbackUrl });
  } catch (e) {
    if (e.definite) {
      await applyRefundState({ models, merchantRefundId, state: "FAILED" });
      throw err(e.message, 422);
    }
    // Outcome unknown (timeout / 5xx): keep the REQUESTED row — it blocks a second
    // payout; "Check status" or the background tick settles it with PhonePe.
    throw err("PhonePe did not confirm the refund request. It is saved as REQUESTED — use Check status before trying again.", 502, { refund });
  }
  const moved = await applyRefundState({ models, merchantRefundId, state: "PENDING" });
  return moved.refund || refund;
};

/**
 * Refund notification (V2 `pg.refund.*` webhook or V1 callback). The body only names
 * the refund; the state is read from PhonePe. A refund made in PhonePe's own
 * dashboard (unknown id) is recorded against its attempt as source DASHBOARD.
 */
export const handleRefundNotification = async ({ models, merchantRefundId, originalAttemptId, amountHint = null }) => {
  const { PaymentRefund } = models;
  let rf = await PaymentRefund.findOne({ merchantRefundId });
  if (!rf) {
    const order = await findOrderByAttemptId(models, originalAttemptId);
    if (!order) return { refund: null, changed: false, known: false };
    try {
      rf = await PaymentRefund.create({
        order: order._id, attemptId: originalAttemptId, merchantRefundId, amount: Number(amountHint) || 0,
        state: "REQUESTED", activeKey: originalAttemptId, source: "DASHBOARD", checkCount: 0,
        nextCheckAt: new Date(Date.now() + reconDelayMs(0)),
      });
    } catch (e) {
      if (e?.code !== 11000) throw e;
      rf = await PaymentRefund.findOne({ merchantRefundId });
      if (!rf) return { refund: null, changed: false, known: false };   // another live refund owns this attempt
    }
  }
  const out = await refreshRefund({ models, merchantRefundId });
  return { ...out, known: true };
};

/**
 * A refund webhook that names only the original order (PhonePe's UPI/net-banking refund samples carry
 * no merchantRefundId): refresh every refund of that attempt still in flight from the status API.
 */
export const handleRefundNotificationByAttempt = async ({ models, originalAttemptId }) => {
  const live = await models.PaymentRefund.find({ attemptId: originalAttemptId, state: { $in: ["REQUESTED", "PENDING"] } });
  let changed = false;
  for (const rf of live) {
    const out = await refreshRefund({ models, merchantRefundId: rf.merchantRefundId });
    changed = changed || out.changed;
  }
  return { checked: live.length, changed };
};

// ── Manual resolution ───────────────────────────────────────────────────────
/**
 * Admin closes a flagged order after dealing with it (refunded in the PhonePe
 * dashboard, goodwill, etc.). Needs a written note; blocked while a refund is
 * still in flight. It records the decision only — it never marks anything paid,
 * never changes the order's status.
 */
export const resolveReview = async ({ models, orderId, note, actor }) => {
  const text = String(note || "").trim();
  if (text.length < 5) throw err("A resolution note (at least 5 characters) is required", 400);
  const open = await models.PaymentRefund.findOne({ order: orderId, state: { $in: ["REQUESTED", "PENDING"] } });
  if (open) throw err("A refund is still in progress — check its status first", 409);
  const updated = await models.Order.findOneAndUpdate(
    { _id: orderId, "paymentRecon.status": { $in: ["OPEN", "REFUNDED"] } },
    { $set: { "paymentRecon.status": "RESOLVED", "paymentRecon.resolvedAt": new Date(), "paymentRecon.resolvedBy": actor, "paymentRecon.note": text.slice(0, 500) } },
    { returnDocument: "after" },
  );
  if (!updated) throw err("This order has no open payment review", 409);
  return updated;
};

// ── Read models for the Admin screens ───────────────────────────────────────
const slim = (o) => ({
  _id: o._id, orderId: o.orderId, status: o.status, orderType: o.orderType, total: o.total,
  paymentStatus: o.paymentStatus, createdAt: o.createdAt, cancelledAt: o.cancelledAt || null,
  paymentState: o.payment?.state || "NONE", paidAttemptId: o.payment?.paidAttemptId || "",
  recon: o.paymentRecon || {},
});

// An unpaid order whose PhonePe attempt is still unanswered this long is "unconfirmed":
// the customer may have paid and the callback was lost. Looks back one week only.
export const UNCONFIRMED_AFTER_MS = 15 * 60 * 1000;
const UNCONFIRMED_LOOKBACK_MS = 7 * 24 * 3600 * 1000;
const plain = (o) => (typeof o?.toObject === "function" ? o.toObject() : { ...o });

/**
 * Everything an Admin must look at, independent of invoice rules or dates:
 *  • reviewKind "FLAGGED"     — late / duplicate / wrong-amount payment (paymentRecon open or refunded)
 *  • reviewKind "UNCONFIRMED" — unpaid, not cancelled, PhonePe attempt PENDING > 15 min or EXPIRED
 * Full order documents (the Admin drawer needs items, customer, totals).
 */
export const listPaymentReviews = async ({ models, includeResolved = false, now = new Date() }) => {
  const { Order, PaymentAttempt } = models;
  const statuses = includeResolved ? ["OPEN", "REFUND_REQUESTED", "REFUNDED", "RESOLVED"] : ["OPEN", "REFUND_REQUESTED", "REFUNDED"];
  const flagged = await Order.find({ "paymentRecon.status": { $in: statuses } }).sort({ "paymentRecon.flaggedAt": -1 }).limit(100).populate("user", "name phone");
  const seen = new Set(flagged.map((o) => String(o._id)));

  const since = new Date(now.getTime() - UNCONFIRMED_LOOKBACK_MS);
  const stale = await PaymentAttempt.find({
    createdAt: { $gte: since },
    $or: [{ state: "EXPIRED" }, { state: "PENDING", createdAt: { $lte: new Date(now.getTime() - UNCONFIRMED_AFTER_MS) } }],
  }).limit(200);
  const ids = [...new Set(stale.map((a) => String(a.order)))].filter((id) => !seen.has(id));
  const unconfirmed = ids.length
    ? await Order.find({ _id: { $in: ids }, paymentStatus: { $ne: "PAID" }, status: { $ne: "CANCELLED" } }).limit(100).populate("user", "name phone")
    : [];

  return [
    ...flagged.map((o) => ({ ...plain(o), reviewKind: "FLAGGED" })),
    ...unconfirmed.map((o) => ({ ...plain(o), reviewKind: "UNCONFIRMED" })),
  ];
};

/** One order's attempts + refunds + eligibility, for the Admin drawer. */
export const getOrderPaymentDetail = async ({ models, orderId }) => {
  const order = await models.Order.findById(orderId);
  if (!order) throw err("Order not found", 404);
  const attempts = await models.PaymentAttempt.find({ order: orderId }).sort({ createdAt: 1 });
  const refunds = await models.PaymentRefund.find({ order: orderId }).sort({ createdAt: 1 });
  const rows = attempts.map((a) => {
    const e = refundEligibility({ order, attempt: a });
    const live = refunds.some((r) => r.attemptId === a.merchantTransactionId && LIVE_REFUND.includes(r.state));
    return {
      id: a.merchantTransactionId, state: a.state, role: a.role, amount: a.amount, paidAmount: a.paidAmount,
      phonepeTransactionId: a.phonepeTransactionId, createdAt: a.createdAt, lastCheckedAt: a.lastCheckedAt,
      checkCount: a.checkCount, checkedBy: a.checkedBy || null,
      canRefund: e.ok && !live, refundBlockedReason: live ? "A refund already exists" : e.ok ? "" : e.reason,
    };
  });
  return {
    order: slim(order), attempts: rows,
    // Canonical state (utils/paymentDisplayState.js) + what the last reconciliation saw.
    displayState: paymentDisplayState(order, refunds),
    lastReconciledAt: attempts.reduce((m, a) => (a.lastCheckedAt && (!m || a.lastCheckedAt > m) ? a.lastCheckedAt : m), null),
    expected: Math.round(Number(order.total) * 100),
    refunds: refunds.map((r) => ({
      merchantRefundId: r.merchantRefundId, attemptId: r.attemptId, amount: r.amount, state: r.state,
      source: r.source, reason: r.reason, requestedBy: r.requestedBy || null, createdAt: r.createdAt,
    })),
  };
};

export { flagRecon };
