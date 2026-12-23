// controllers/paymentAdminController.js
// ─────────────────────────────────────────────────────────────────────────────
// Admin/Manager payment-review endpoints (see routes/adminRoutes.js for the RBAC:
// view + re-check = admin or manager, refund + resolve = admin only). Thin: the
// rules live in services/paymentReconService.js.
// ─────────────────────────────────────────────────────────────────────────────
import {
  recheckOrderPayments, requestRefund, refreshRefund, resolveReview,
  listPaymentReviews, getOrderPaymentDetail,
} from "../services/paymentReconService.js";
import { buildActor } from "../services/orderService.js";
import { afterPaymentApplied } from "../services/payFirstService.js";
import { emitPaymentStatusChanged, emitPayFirstPromoted } from "../sockets/socket.js";
import { apiBase } from "./paymentController.js";

const fail = (res, err) => res.status(err.statusCode || 500).json({ message: err.message, ...(err.refund ? { refund: err.refund } : {}) });

// GET /api/admin/payments/review?resolved=1
export const getPaymentReviews = async (req, res) => {
  try { res.json({ orders: await listPaymentReviews({ models: req.models, includeResolved: req.query.resolved === "1" }) }); }
  catch (err) { fail(res, err); }
};

// GET /api/admin/orders/:id/payment/detail
export const getPaymentDetail = async (req, res) => {
  try { res.json(await getOrderPaymentDetail({ models: req.models, orderId: req.params.id })); }
  catch (err) { fail(res, err); }
};

// POST /api/admin/orders/:id/payment/recheck — asks PhonePe directly; applies only a verified result.
export const recheckPayment = async (req, res) => {
  try {
    const out = await recheckOrderPayments({ models: req.models, orderId: req.params.id, actor: buildActor(req.user) });
    if (out.changed) emitPaymentStatusChanged(req.tenantKey, out.order);
    const { order, promoted } = await afterPaymentApplied({ models: req.models, order: out.order });
    if (promoted) emitPayFirstPromoted(req.tenantKey, order);
    res.json({ attempts: out.attempts, paymentStatus: (order || out.order).paymentStatus, status: (order || out.order).status });
  } catch (err) { fail(res, err); }
};

// POST /api/admin/orders/:id/payment/refund   { attemptId, reason }   (admin only)
export const startRefund = async (req, res) => {
  try {
    const refund = await requestRefund({
      models: req.models, orderId: req.params.id, attemptId: req.body?.attemptId, reason: req.body?.reason,
      actor: buildActor(req.user), callbackUrl: `${apiBase(req)}/api/payments/phonepe/callback`,
    });
    res.status(201).json({ refund: { merchantRefundId: refund.merchantRefundId, state: refund.state, amount: refund.amount } });
  } catch (err) { fail(res, err); }
};

// POST /api/admin/orders/:id/payment/refunds/:refundId/check
export const checkRefund = async (req, res) => {
  try {
    const rf = await req.models.PaymentRefund.findOne({ merchantRefundId: String(req.params.refundId), order: req.params.id });
    if (!rf) return res.status(404).json({ message: "Refund not found for this order" });
    const { refund } = await refreshRefund({ models: req.models, merchantRefundId: rf.merchantRefundId });
    res.json({ refund: { merchantRefundId: refund.merchantRefundId, state: refund.state, amount: refund.amount } });
  } catch (err) { fail(res, err); }
};

// POST /api/admin/orders/:id/payment/resolve   { note }   (admin only)
export const resolvePaymentReview = async (req, res) => {
  try {
    const o = await resolveReview({ models: req.models, orderId: req.params.id, note: req.body?.note, actor: buildActor(req.user) });
    res.json({ recon: o.paymentRecon });
  } catch (err) { fail(res, err); }
};
