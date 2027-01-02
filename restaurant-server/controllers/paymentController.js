// controllers/paymentController.js
// ─────────────────────────────────────────────────────────────────────────────
// Thin HTTP layer over services/paymentService.js (gateway, attempts, atomic
// apply) and services/paymentReconService.js (refunds, review). All checksum /
// gateway / idempotency logic lives there.
// ─────────────────────────────────────────────────────────────────────────────

import {
  isPhonePeConfigured, initiatePhonePePayment, fetchPhonePeStatus,
  applyPhonePeResult, decodeCallback, verifyCallbackSignature, isFinalAttemptState,
  phonePeApiVersion, verifyWebhookAuth, parseWebhookEvent, configuredMerchantId,
  findOrderByAttemptId,
} from "../services/paymentService.js";
import { handleRefundNotification, handleRefundNotificationByAttempt } from "../services/paymentReconService.js";
import { assertCanViewOrder, assertCanViewPaymentStatus } from "../services/orderService.js";
import { signPaymentReturnToken } from "../utils/guestOrderToken.js";
import { afterPaymentApplied } from "../services/payFirstService.js";
import { emitPaymentStatusChanged, emitPayFirstPromoted } from "../sockets/socket.js";
import { paymentOptions } from "../utils/paymentMode.js";
import { deliveryPaymentOptions } from "../utils/delivery.js";
import { paymentDisplayState, canRetryOnlinePayment, PENDING_RETRY_AFTER_MS } from "../utils/paymentDisplayState.js";

// Age of the order's latest gateway attempt (Infinity when unknown / none).
const latestAttemptAgeMs = async (models, order) => {
  const id = order.payment?.merchantTransactionId;
  if (!id) return Infinity;
  const row = await models.PaymentAttempt?.findOne({ merchantTransactionId: id });
  const t = row?.createdAt ? new Date(row.createdAt).getTime() : null;
  return t ? Date.now() - t : Infinity;
};

// After a verified result was applied: tell the screens, and — whether or not THIS
// call changed anything — promote a paid pay-first order (idempotent). The second
// part matters for retries: if the first delivery applied the payment and then
// failed before promoting, the redelivery (changed = false) still finishes the job.
const settle = async (req, updated, changed) => {
  if (!updated) return updated;
  if (changed) emitPaymentStatusChanged(req.tenantKey, updated);
  const { order, promoted } = await afterPaymentApplied({ models: req.models, order: updated });
  if (promoted) emitPayFirstPromoted(req.tenantKey, order);
  return order || updated;
};

export const WEBHOOK_VERIFY_TIMEOUT_MS = 3000;
const clientBase = () => (process.env.CLIENT_URL || "").replace(/\/+$/, "");

// Public base URL of THIS backend — used to build the PhonePe callback URL.
// Prefer an explicit env var; fall back to the incoming request's own host
// (correct on Render/most PaaS, where the proxy sets Host + x-forwarded-proto).
export const apiBase = (req) => {
  const env = (process.env.PUBLIC_API_URL || "").replace(/\/+$/, "");
  if (env) return env;
  const proto = req.get("x-forwarded-proto") || req.protocol || "https";
  return `${proto}://${req.get("host")}`;
};

// ── POST /api/payments/phonepe/initiate   { orderId } ──────────────────────
// Guest (x-guest-order-token) or logged-in customer. Returns { redirectUrl }.
export const initiatePhonePe = async (req, res) => {
  try {
    if (!req.models) return res.status(503).json({ message: "Restaurant database unavailable" });
    if (!isPhonePeConfigured()) {
      return res.status(503).json({ message: "Online payment is not available right now" });
    }

    const { Order } = req.models;
    const { orderId } = req.body || {};
    if (!orderId) return res.status(400).json({ message: "orderId is required" });

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: "Order not found" });
    assertCanViewOrder(req, order);

    if (order.status === "CANCELLED") return res.status(409).json({ message: "This order was cancelled" });
    if (order.paymentStatus === "PAID") return res.status(409).json({ message: "This order is already paid" });
    if (order.status === "AWAITING_PAYMENT" && order.paymentDeadline && new Date() > order.paymentDeadline) {
      return res.status(409).json({ code: "PAYMENT_EXPIRED", message: "The time to pay for this order has run out — please place it again" });
    }

    // ── The restaurant's CURRENT rules, read from the database every time ──
    // (never the client): the order must be an online one, and the admin must
    // still allow online payment — e.g. Admin switched BOTH → CASH while the
    // customer's checkout was open.
    if (order.paymentMethod !== "Online") {
      return res.status(400).json({ code: "PAYMENT_METHOD_NOT_ALLOWED", message: "This order was not placed as an online payment" });
    }
    const profile = await req.models.RestaurantProfile.findOne();
    const onlineOk = order.orderType === "ONLINE"
      ? deliveryPaymentOptions({ profile, phonePeEnabled: true }).methods.includes("Online")
      : paymentOptions({ mode: profile?.paymentMode, phonePeEnabled: true }).methods.includes("Online");
    if (!onlineOk) {
      return res.status(409).json({ code: "PAYMENT_MODE_CHANGED", message: "Online payment is no longer accepted by this restaurant — please pay by cash or ask the staff" });
    }

    // Retry safety: the same order may get a new attempt after a failure, but not while
    // the previous attempt is young and still pending — check PhonePe first.
    if (order.payment?.merchantTransactionId && order.payment.state === "PENDING") {
      try {
        const result = await fetchPhonePeStatus({ order });
        const { order: after, changed } = await applyPhonePeResult({
          models: req.models, orderId: order._id, merchantTransactionId: order.payment.merchantTransactionId, result,
        });
        await settle(req, after, changed);
        if (after?.paymentStatus === "PAID") return res.status(409).json({ code: "ALREADY_PAID", message: "This order is already paid" });
        if (after?.payment) order.payment = after.payment;
      } catch (e) {
        console.error("initiatePhonePe pre-check failed:", e.message);
      }
      const age = await latestAttemptAgeMs(req.models, order);
      if (!canRetryOnlinePayment(order, { attemptAgeMs: age })) {
        return res.status(409).json({
          code: "PAYMENT_PENDING", retryAfterSeconds: Math.ceil(Math.max(0, PENDING_RETRY_AFTER_MS - age) / 1000),
          message: "Your previous payment is still being confirmed. If you already paid, please wait a moment — otherwise you can retry shortly.",
        });
      }
    }

    // rt = short-lived payment-return token (utils/guestOrderToken.js): lets
    // the return page show the PII-free payment status even if the customer
    // lands back without their login. It is NOT proof of payment and unlocks
    // nothing else — the status is still verified with PhonePe server-side.
    const redirectUrl = `${clientBase()}/order/${order._id}?payment=phonepe&rt=${encodeURIComponent(signPaymentReturnToken(order._id))}`;
    const callbackUrl = `${apiBase(req)}/api/payments/phonepe/callback`;

    const { redirectUrl: payUrl } = await initiatePhonePePayment({ order, redirectUrl, callbackUrl, models: req.models });
    res.json({ redirectUrl: payUrl });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
};

// ── GET /api/payments/phonepe/status/:orderId ─────────────────────────────
// Called by the customer app after it is redirected back from PhonePe. Does a
// live, checksum-signed status query and (atomically) applies the result.
export const phonePeOrderStatus = async (req, res) => {
  try {
    const { Order } = req.models;
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: "Order not found" });
    // Owner / staff / guest token — or the payment-return token (restricted
    // response below: payment state, order number, total; no customer data).
    assertCanViewPaymentStatus(req, order);

    let current = order;
    if (
      isPhonePeConfigured() &&
      order.payment?.merchantTransactionId &&
      !isFinalAttemptState(order.payment?.state)
    ) {
      try {
        const result = await fetchPhonePeStatus({ order });
        const { order: updated, changed } = await applyPhonePeResult({
          models: req.models,
          orderId: order._id,
          merchantTransactionId: order.payment.merchantTransactionId,
          result,
        });
        current = (await settle(req, updated, changed)) || updated || order;
      } catch (e) {
        // Network / gateway hiccup — fall through with the un-refreshed order.
        console.error("phonePeOrderStatus refresh failed:", e.message);
      }
    }

    const refunds = (await req.models.PaymentRefund?.find({ order: order._id }).lean?.()) ?? [];
    const age = await latestAttemptAgeMs(req.models, current);
    res.json({
      status: current.status,
      paymentStatus: current.paymentStatus,
      paymentMethod: current.paymentMethod,
      paymentState: current.payment?.state || "NONE",
      // Canonical state for the screens (utils/paymentDisplayState.js).
      displayState: paymentDisplayState(current, refunds),
      canRetry: canRetryOnlinePayment(current, { attemptAgeMs: age }),
      orderNumber: current.orderId || "",
      total: current.total,
      paymentDeadline: current.paymentDeadline || null,
      // Reference to quote to the restaurant — PhonePe's id once known, else ours.
      paymentReference: current.paymentStatus === "PAID"
        ? (current.payment?.phonepeTransactionId || current.payment?.paidAttemptId || current.payment?.merchantTransactionId || "")
        : "",
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
};

// ── POST /api/payments/phonepe/callback   (PhonePe server-to-server, V1) ────
// No JWT — authenticated by the X-VERIFY checksum on the body.
//   400  bad signature / malformed body            — PhonePe's request is wrong, don't retry
//   200  handled, duplicate, or an id we don't know — nothing to retry
//   5xx  OUR failure (DB down, status check failed) — PhonePe retries; safe, because
//        every write below is an atomic conditional update (a redelivery is a no-op
//        if the first one already landed, and finishes the job if it didn't).
export const phonePeCallback = async (req, res) => {
  try {
    if (!req.models) return res.status(503).json({ message: "Restaurant database unavailable" });
    const signature = req.get("X-VERIFY");
    const b64 = req.body?.response;
    if (!b64 || !verifyCallbackSignature(b64, signature)) {
      return res.status(400).json({ message: "Invalid callback signature" });
    }

    const decoded = decodeCallback(req.body);
    if (!decoded?.merchantTransactionId) {
      return res.status(400).json({ message: "Malformed callback" });
    }
    const myMid = configuredMerchantId();
    if (decoded.merchantId && myMid && decoded.merchantId !== myMid) {
      console.warn("[phonepe-callback] ignored: merchant id does not match this account");
      return res.status(200).json({ ok: true });
    }

    // A refund's callback carries the REFUND transaction id — verify it with PhonePe.
    const refund = await req.models.PaymentRefund?.findOne({ merchantRefundId: decoded.merchantTransactionId });
    if (refund) {
      await handleRefundNotification({ models: req.models, merchantRefundId: refund.merchantRefundId, originalAttemptId: refund.attemptId });
      return res.status(200).json({ ok: true });
    }

    const order = await findOrderByAttemptId(req.models, decoded.merchantTransactionId);
    // Unknown id — nothing we can do, and retrying won't change that: ack.
    if (!order) {
      console.warn(`[phonepe-callback] no order for ${decoded.merchantTransactionId}`);
      return res.status(200).json({ ok: true });
    }

    // V1: the checksum-verified callback IS the proof (same contract as before);
    // the amount is still checked inside applyPhonePeResult.
    const { order: updated, changed } = await applyPhonePeResult({
      models: req.models, orderId: order._id,
      merchantTransactionId: decoded.merchantTransactionId, result: decoded,
    });
    await settle(req, updated, changed);

    res.status(200).json({ ok: true });
  } catch (err) {
    // OUR failure → 5xx so PhonePe redelivers. Never 200 for a payment we failed to record.
    console.error("phonePeCallback error:", err.message);
    res.status(500).json({ message: "Temporary error, please retry" });
  }
};

// ── POST /api/payments/phonepe/webhook   (PhonePe Standard Checkout V2) ─────
// Server-to-server, no JWT. Authenticated by `Authorization: SHA256(user:pass)`
// (PHONEPE_WEBHOOK_USERNAME / _PASSWORD). Even an authenticated body is NOT
// trusted for the outcome: it only says WHICH order/refund changed. The outcome
// is re-read from PhonePe's status API, then applied atomically + idempotently.
//   401 bad/missing auth · 400 malformed · 200 handled / ignored / unknown id
//   5xx when PhonePe could not be reached or we failed (PhonePe redelivers; idempotent)
export const phonePeWebhook = async (req, res) => {
  const log = (msg) => console.log(`[phonepe-webhook] ${msg}`);
  try {
    if (phonePeApiVersion() !== "V2" || !isPhonePeConfigured()) {
      return res.status(503).json({ message: "Webhook not enabled" });
    }
    if (!verifyWebhookAuth(req.get("Authorization"))) {
      log("rejected: authentication failed");
      return res.status(401).json({ message: "Unauthorized" });
    }

    const evt = parseWebhookEvent(req.body);
    if (evt.kind === "INVALID") {
      log(`rejected: invalid payload (${evt.reason})`);
      return res.status(400).json({ message: "Invalid webhook payload" });
    }
    if (evt.kind === "IGNORED") {
      log(`ignored event ${String(evt.event).slice(0, 60)}`);
      return res.status(200).json({ ok: true, ignored: true });
    }
    const myMid = configuredMerchantId();
    if (evt.merchantId && myMid && evt.merchantId !== myMid) {
      log(`ignored ${evt.event}: merchant id does not match this account`);
      return res.status(200).json({ ok: true, ignored: true });
    }

    if (evt.kind === "REFUND" && !evt.merchantRefundId) {
      const out = await handleRefundNotificationByAttempt({ models: req.models, originalAttemptId: evt.originalMerchantOrderId });
      log(`refund event for ${evt.originalMerchantOrderId}: ${out.checked} open refund(s) re-checked${out.changed ? ", updated" : ""}`);
      return res.status(200).json({ ok: true });
    }
    if (evt.kind === "REFUND") {
      const out = await handleRefundNotification({
        models: req.models, merchantRefundId: evt.merchantRefundId,
        originalAttemptId: evt.originalMerchantOrderId, amountHint: evt.amount,
      });
      log(`refund ${evt.merchantRefundId} → ${out.refund?.state || "unknown order"}${out.changed ? "" : " (no change)"}`);
      return res.status(200).json({ ok: true });
    }

    // ORDER event — any attempt of any order (not only the latest).
    const order = await findOrderByAttemptId(req.models, evt.merchantOrderId);
    if (!order) {
      log(`${evt.event}: no order for ${evt.merchantOrderId}`);
      return res.status(200).json({ ok: true });
    }
    const row = await req.models.PaymentAttempt?.findOne({ merchantTransactionId: evt.merchantOrderId });
    const knownState = row?.state ?? (order.payment?.merchantTransactionId === evt.merchantOrderId ? order.payment?.state : "");
    if (isFinalAttemptState(knownState)) {
      // Duplicate delivery — but still finish promotion if a previous delivery stopped half-way.
      await settle(req, order, false);
      log(`${evt.event}: ${evt.merchantOrderId} already final (${knownState}) — duplicate`);
      return res.status(200).json({ ok: true });
    }

    // PhonePe wants a 2xx within 3–5 s: bound the verification call so a slow PhonePe makes us answer
    // 503 (PhonePe redelivers; everything below is idempotent) instead of timing PhonePe out.
    const result = await fetchPhonePeStatus({ order, merchantTransactionId: evt.merchantOrderId, timeoutMs: WEBHOOK_VERIFY_TIMEOUT_MS });
    const { order: updated, changed, mismatch } = await applyPhonePeResult({
      models: req.models, orderId: order._id, merchantTransactionId: evt.merchantOrderId, result,
    });
    await settle(req, updated, changed);
    log(`${evt.event}: ${evt.merchantOrderId} verified ${result.state}${mismatch ? " AMOUNT_MISMATCH" : ""}${changed ? " applied" : " no change"}`);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("[phonepe-webhook] processing failed:", err.statusCode || "", err.message);
    return res.status(err.statusCode === 502 ? 503 : 500).json({ message: "Temporary error, retry" });
  }
};
