// test/paymentReconciliation.test.js
// ─────────────────────────────────────────────────────────────────────────────
// Regression tests for the PhonePe P0/P1 fixes (V1, the default version):
//   multiple attempts · old attempt succeeding after a retry · duplicate payments ·
//   payment after cancellation · callback failure/retry · API timeout · pending
//   reconciliation (pay-first AND non-pay-first) with back-off · Admin re-check
//   authorization · amount mismatch · refunds (duplicate prevention, status).
// No network, no database: axios is stubbed, data lives in test/fakeMongo.js.
//   node test/paymentReconciliation.test.js
// ─────────────────────────────────────────────────────────────────────────────
import assert from "node:assert/strict";
import crypto from "node:crypto";
import axios from "axios";

process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";
process.env.PHONEPE_ENV = "SANDBOX";
process.env.PHONEPE_MERCHANT_ID = "TESTMERCHANT";
process.env.PHONEPE_SALT_KEY = "test-salt-key-123";
process.env.PHONEPE_SALT_INDEX = "1";
delete process.env.PHONEPE_API_VERSION;            // V1 must be the default

const svc = await import("../services/paymentService.js");
const recon = await import("../services/paymentReconService.js");
const ctl = await import("../controllers/paymentController.js");
const admin = await import("../controllers/paymentAdminController.js");
const { FakeModel } = await import("./fakeMongo.js");
const { requireAdmin, requireManagement } = await import("../middleware/rbac.js");
const adminRouter = (await import("../routes/adminRoutes.js")).default;

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok - ${name}`); }
  catch (err) { failed++; console.error(`  FAIL - ${name}\n         ${err.stack || err.message}`); }
};
const quiet = async (fn) => { const l = [console.log, console.error, console.warn]; console.log = console.error = console.warn = () => {}; try { return await fn(); } finally { [console.log, console.error, console.warn] = l; } };

// ── axios stub ──────────────────────────────────────────────────────────────
let calls = [];
let routes = [];                                   // [{ match(url), reply(url, body) }]
const when = (frag, reply) => routes.unshift({ frag, reply });
const answer = (method, url, body) => {
  calls.push({ method, url, body });
  const r = routes.find((x) => url.includes(x.frag));
  if (!r) throw new Error(`unscripted ${method} ${url}`);
  const v = typeof r.reply === "function" ? r.reply(url, body) : r.reply;
  if (v instanceof Error) throw v;
  return { data: v };
};
axios.post = async (url, body) => answer("post", url, body);
axios.get = async (url) => answer("get", url);
const reset = () => { calls = []; routes = []; };
const statusOf = (code, amount, txn = "PPTXN") => ({ code, data: { transactionId: txn, amount } });
const timeout = () => Object.assign(new Error("timeout of 15000ms exceeded"), { code: "ECONNABORTED" });
const refundCalls = () => calls.filter((c) => c.url.endsWith("/pg/v1/refund"));

// ── world ───────────────────────────────────────────────────────────────────
const world = (orderOver = {}) => {
  const Order = new FakeModel("Order");
  const PaymentAttempt = new FakeModel("PaymentAttempt", { unique: [["merchantTransactionId"]], defaults: () => ({ checkCount: 0, role: "", paidAmount: 0 }) });
  const PaymentRefund = new FakeModel("PaymentRefund", { unique: [["merchantRefundId"], ["activeKey"]], defaults: () => ({ checkCount: 0, activeKey: null }) });
  const models = { Order, PaymentAttempt, PaymentRefund };
  const raw = Order._insert({
    orderId: "ORD-7", status: "CONFIRMED", orderType: "TAKEAWAY", total: 250, paymentStatus: "PENDING_VERIFICATION",
    paymentMethod: "Cash", payment: { provider: "NONE", state: "CREATED" }, paymentRecon: { reason: "", status: "", attemptIds: [] }, ...orderOver,
  });
  const doc = () => Order.docs.find((d) => d._id === raw._id);
  // A mutable "mongoose-like" doc whose save() persists payment back to the store.
  const live = () => { const o = structuredClone(doc()); o.save = async () => { doc().payment = structuredClone(o.payment); }; return o; };
  const initiate = async () => {
    when("/pg/v1/pay", { success: true, code: "SUCCESS", data: { instrumentResponse: { redirectInfo: { url: "https://pay.example/x" } } } });
    return svc.initiatePhonePePayment({ order: live(), redirectUrl: "https://app/o", callbackUrl: "https://api/cb", models });
  };
  const attemptRow = (id) => PaymentAttempt.docs.find((a) => a.merchantTransactionId === id);
  return { models, id: raw._id, doc, live, initiate, attemptRow, Order, PaymentAttempt, PaymentRefund };
};
const ok = (amount = 25000, code = "PAYMENT_SUCCESS") => ({ state: svc.mapPhonePeCode(code), code, phonepeTransactionId: "PPTXN", amount });
const apply = (w, mtid, result, actor) => svc.applyPhonePeResult({ models: w.models, orderId: w.id, merchantTransactionId: mtid, result, actor });

// V1 signed callback
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const signedCallback = (mtid, code = "PAYMENT_SUCCESS", amount = 25000, extra = {}) => {
  const response = Buffer.from(JSON.stringify({ code, data: { merchantId: "TESTMERCHANT", merchantTransactionId: mtid, transactionId: "PPCB", amount, ...extra } })).toString("base64");
  return { body: { response }, sig: `${sha(response + "test-salt-key-123")}###1` };
};
const run = async (handler, { models, body, headers = {}, params = {}, query = {}, user = null }) => {
  const req = { models, tenantKey: "t", body, params, query, user, get: (h) => headers[h] ?? headers[h?.toLowerCase()] ?? "", headers, protocol: "https" };
  const out = { status: 200, json: null };
  const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
  await handler(req, res);
  return out;
};
const callback = (w, mtid, code, amount, extra) => { const c = signedCallback(mtid, code, amount, extra); return run(ctl.phonePeCallback, { models: w.models, body: c.body, headers: { "X-VERIFY": c.sig } }); };
const adminUser = { _id: "a1", role: "admin", name: "Asha" };
const managerUser = { _id: "m1", role: "manager", name: "Manoj" };

console.log("── defaults ──────────────────────────────────");
await test("V1 is still the default version", () => {
  assert.equal(svc.phonePeApiVersion(), "V1");
  assert.equal(svc.isPhonePeConfigured(), true);
});

console.log("── P0-1 multiple attempts ────────────────────");
await test("each attempt is stored separately; a retry never overwrites an earlier pending one", async () => {
  reset(); const w = world();
  const a1 = await w.initiate();
  const a2 = await w.initiate();
  assert.notEqual(a1.merchantTransactionId, a2.merchantTransactionId);
  assert.equal(w.PaymentAttempt.docs.length, 2);
  assert.ok(w.attemptRow(a1.merchantTransactionId) && w.attemptRow(a2.merchantTransactionId));
  assert.equal(w.attemptRow(a1.merchantTransactionId).state, "PENDING");
  assert.equal(w.doc().payment.merchantTransactionId, a2.merchantTransactionId, "Order.payment mirrors the latest");
  assert.equal(w.attemptRow(a2.merchantTransactionId).amount, 25000);
});
await test("a failed initiate marks its attempt FAILED (never left to be polled)", async () => {
  reset(); const w = world();
  when("/pg/v1/pay", () => Object.assign(new Error("boom"), { response: { status: 500, data: {} } }));
  await quiet(() => assert.rejects(svc.initiatePhonePePayment({ order: w.live(), redirectUrl: "r", callbackUrl: "c", models: w.models })));
  assert.equal(w.PaymentAttempt.docs.length, 1); assert.equal(w.PaymentAttempt.docs[0].state, "FAILED");
});
await test("OLD attempt succeeds after a retry → order PAID once, by the old attempt, verified amount", async () => {
  reset(); const w = world();
  const a1 = (await w.initiate()).merchantTransactionId; const a2 = (await w.initiate()).merchantTransactionId;
  const r = await apply(w, a1, ok());
  assert.equal(r.changed, true);
  assert.equal(w.doc().paymentStatus, "PAID"); assert.equal(w.doc().paymentMethod, "Online");
  assert.equal(w.doc().payment.paidAttemptId, a1);
  assert.equal(w.attemptRow(a1).state, "SUCCESS"); assert.equal(w.attemptRow(a1).role, "PRIMARY");
  assert.equal(w.attemptRow(a2).state, "PENDING", "the newer attempt is untouched");
  assert.equal(w.doc().paymentRecon.reason, "");
});
await test("callback for the OLD attempt is matched by attempt id (not just the latest)", async () => {
  reset(); const w = world();
  const a1 = (await w.initiate()).merchantTransactionId; await w.initiate();
  const r = await quiet(() => callback(w, a1));
  assert.equal(r.status, 200); assert.equal(w.doc().paymentStatus, "PAID"); assert.equal(w.doc().payment.paidAttemptId, a1);
});
await test("old attempt with the WRONG amount is not paid → AMOUNT_MISMATCH + review", async () => {
  reset(); const w = world();
  const a1 = (await w.initiate()).merchantTransactionId; await w.initiate();
  const r = await quiet(() => apply(w, a1, ok(100)));
  assert.equal(r.mismatch, true);
  assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
  assert.equal(w.attemptRow(a1).state, "AMOUNT_MISMATCH"); assert.equal(w.attemptRow(a1).paidAmount, 100);
  assert.equal(w.doc().paymentRecon.reason, "AMOUNT_MISMATCH"); assert.equal(w.doc().paymentRecon.status, "OPEN");
});
await test("old attempt for an order whose total changed since → not paid, flagged", async () => {
  reset(); const w = world();
  const a1 = (await w.initiate()).merchantTransactionId; await w.initiate();
  w.doc().total = 300;
  await quiet(() => apply(w, a1, ok()));
  assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.doc().paymentRecon.reason, "AMOUNT_MISMATCH");
});
await test("an attempt id that belongs to ANOTHER order is ignored", async () => {
  reset(); const w = world(); const other = world();
  const b = (await other.initiate()).merchantTransactionId;
  const r = await apply(w, b, ok());
  assert.equal(r.changed, false); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
});
await test("duplicate delivery for an old attempt is a no-op", async () => {
  reset(); const w = world();
  const a1 = (await w.initiate()).merchantTransactionId; await w.initiate();
  await apply(w, a1, ok()); const paidAt = w.doc().paidAt;
  const again = await apply(w, a1, ok());
  assert.equal(again.changed, false); assert.equal(w.doc().paidAt, paidAt);
});

console.log("── P0-1 duplicate successful payments ────────");
await test("second successful attempt = DUPLICATE: recorded, bill untouched, flagged for refund review", async () => {
  reset(); const w = world();
  const a1 = (await w.initiate()).merchantTransactionId; const a2 = (await w.initiate()).merchantTransactionId;
  await apply(w, a1, ok()); const paidAt = w.doc().paidAt;
  const r = await apply(w, a2, ok());
  assert.equal(r.changed, true);
  assert.equal(w.doc().payment.paidAttemptId, a1, "the original payment stays the settling one");
  assert.equal(w.doc().paidAt, paidAt);
  assert.equal(w.doc().paymentRecon.reason, "DUPLICATE_PAYMENT"); assert.equal(w.doc().paymentRecon.status, "OPEN");
  assert.deepEqual(w.doc().paymentRecon.attemptIds, [a2]);
  assert.equal(w.attemptRow(a2).state, "SUCCESS"); assert.equal(w.attemptRow(a2).role, "DUPLICATE");
});
await test("cash taken by staff, THEN PhonePe succeeds → flagged duplicate, cash record not rewritten", async () => {
  reset(); const w = world();
  const a1 = (await w.initiate()).merchantTransactionId;
  w.doc().paymentStatus = "PAID"; w.doc().paymentMethod = "Cash"; w.doc().paidBy = { name: "Waiter" };
  await apply(w, a1, ok());
  assert.equal(w.doc().paymentMethod, "Cash"); assert.equal(w.doc().paidBy.name, "Waiter");
  assert.equal(w.doc().paymentRecon.reason, "DUPLICATE_PAYMENT");
});
await test("Admin detail lists both payments; only the duplicate is refundable", async () => {
  reset(); const w = world();
  const a1 = (await w.initiate()).merchantTransactionId; const a2 = (await w.initiate()).merchantTransactionId;
  await apply(w, a1, ok()); await apply(w, a2, ok());
  const d = await recon.getOrderPaymentDetail({ models: w.models, orderId: w.id });
  const row = (id) => d.attempts.find((x) => x.id === id);
  assert.equal(row(a1).canRefund, false); assert.match(row(a1).refundBlockedReason, /live order/);
  assert.equal(row(a2).canRefund, true);
  const list = await recon.listPaymentReviews({ models: w.models });
  assert.equal(list.length, 1); assert.equal(list[0].paymentRecon.reason, "DUPLICATE_PAYMENT");
});

console.log("── P0-2 payment after cancellation ───────────");
await test("verified payment on a CANCELLED order: recorded as LATE_PAYMENT, stays CANCELLED, never promoted", async () => {
  reset(); const w = world({ status: "CANCELLED", cancelReason: "Not paid in time", cancelledAt: new Date(), statusHistory: [{ status: "CANCELLED" }] });
  const a1 = (await w.initiate()).merchantTransactionId;
  const r = await apply(w, a1, ok());
  assert.equal(w.doc().status, "CANCELLED"); assert.equal(w.doc().cancelReason, "Not paid in time");
  assert.equal(w.doc().statusHistory.length, 1, "cancellation history preserved, nothing appended");
  assert.equal(w.doc().paymentStatus, "PAID");
  assert.equal(w.doc().paymentRecon.reason, "LATE_PAYMENT"); assert.equal(w.doc().paymentRecon.status, "OPEN");
  assert.equal(w.attemptRow(a1).role, "LATE");
  const after = await (await import("../services/payFirstService.js")).afterPaymentApplied({ models: w.models, order: r.order });
  assert.equal(after.promoted, false); assert.equal(w.doc().status, "CANCELLED");
});
await test("late payment through an OLDER attempt behaves the same", async () => {
  reset(); const w = world();
  const a1 = (await w.initiate()).merchantTransactionId; await w.initiate();
  w.doc().status = "CANCELLED";
  await apply(w, a1, ok());
  assert.equal(w.doc().status, "CANCELLED"); assert.equal(w.doc().paymentRecon.reason, "LATE_PAYMENT"); assert.equal(w.attemptRow(a1).role, "LATE");
});
await test("a late payment is refundable (order cancelled), with a written reason", async () => {
  reset(); const w = world({ status: "CANCELLED" });
  const a1 = (await w.initiate()).merchantTransactionId; await apply(w, a1, ok());
  const e = recon.refundEligibility({ order: w.doc(), attempt: w.attemptRow(a1) });
  assert.equal(e.ok, true); assert.equal(e.amount, 25000);
});

console.log("── P1-5 callback error handling ──────────────");
await test("callback: bad signature → 400, nothing written", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  const c = signedCallback(a1);
  const r = await run(ctl.phonePeCallback, { models: w.models, body: c.body, headers: { "X-VERIFY": "bad###1" } });
  assert.equal(r.status, 400); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
});
await test("callback: malformed body → 400", async () => {
  reset(); const w = world();
  const r = await run(ctl.phonePeCallback, { models: w.models, body: {}, headers: {} });
  assert.equal(r.status, 400);
});
await test("callback: unknown attempt id → 200 (nothing to retry)", async () => {
  reset(); const w = world();
  assert.equal((await quiet(() => callback(w, "Tdoesnotexist"))).status, 200);
});
await test("callback: DATABASE FAILURE → 500 (PhonePe retries), nothing acknowledged", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  const real = w.PaymentAttempt.findOne.bind(w.PaymentAttempt);
  w.PaymentAttempt.findOne = () => { throw new Error("db down"); };
  const r = await quiet(() => callback(w, a1));
  assert.equal(r.status, 500); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
  w.PaymentAttempt.findOne = real;
  const retry = await quiet(() => callback(w, a1));            // PhonePe's redelivery
  assert.equal(retry.status, 200); assert.equal(w.doc().paymentStatus, "PAID");
});
await test("callback: DB failure WHILE applying → 500, and the redelivery still lands exactly once", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  const real = w.Order.findOneAndUpdate.bind(w.Order); let boom = true;
  w.Order.findOneAndUpdate = (...args) => { if (boom) { boom = false; throw new Error("write failed"); } return real(...args); };
  assert.equal((await quiet(() => callback(w, a1))).status, 500);
  assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
  assert.equal((await quiet(() => callback(w, a1))).status, 200); assert.equal(w.doc().paymentStatus, "PAID");
});
await test("callback: DUPLICATE delivery is idempotent (one apply, same paidAt)", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  await quiet(() => callback(w, a1)); const paidAt = w.doc().paidAt;
  assert.equal((await quiet(() => callback(w, a1))).status, 200);
  assert.equal(w.doc().paidAt, paidAt); assert.equal(w.doc().paymentRecon.reason, "");
});
await test("callback: another merchant's id is ignored (200), not applied", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  const r = await quiet(() => callback(w, a1, "PAYMENT_SUCCESS", 25000, { merchantId: "OTHERSHOP" }));
  assert.equal(r.status, 200); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
});
await test("callback: wrong amount → not paid, flagged", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  await quiet(() => callback(w, a1, "PAYMENT_SUCCESS", 100));
  assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.doc().payment.state, "AMOUNT_MISMATCH");
  assert.equal(w.doc().paymentRecon.reason, "AMOUNT_MISMATCH"); assert.equal(w.attemptRow(a1).state, "AMOUNT_MISMATCH");
});

console.log("── P1-6 reconciliation tick ──────────────────");
const T0 = new Date("2026-12-01T10:00:00Z");
const later = (ms) => new Date(T0.getTime() + ms);
const dueNow = (w) => { for (const a of w.PaymentAttempt.docs) a.nextCheckAt = T0; };
await test("PENDING attempt: checked, still pending → exponential back-off + count, not re-checked early", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId; dueNow(w);
  when("/pg/v1/status/", statusOf("PAYMENT_PENDING", null));
  const s1 = await quiet(() => recon.runPaymentReconTick({ models: w.models, now: T0 }));
  assert.equal(s1.checked, 1); assert.equal(w.attemptRow(a1).checkCount, 1);
  assert.equal(w.attemptRow(a1).nextCheckAt.getTime(), T0.getTime() + svc.reconDelayMs(0));
  const s2 = await quiet(() => recon.runPaymentReconTick({ models: w.models, now: later(10_000) }));
  assert.equal(s2.checked, 0, "not due yet");
  const s3 = await quiet(() => recon.runPaymentReconTick({ models: w.models, now: later(31_000) }));
  assert.equal(s3.checked, 1);
  assert.equal(w.attemptRow(a1).nextCheckAt.getTime(), later(31_000).getTime() + svc.reconDelayMs(1));
});
await test("back-off doubles and is capped", () => {
  assert.equal(svc.reconDelayMs(0), 30_000); assert.equal(svc.reconDelayMs(1), 60_000); assert.equal(svc.reconDelayMs(2), 120_000);
  assert.equal(svc.reconDelayMs(20), 15 * 60_000);
});
await test("NON-pay-first order (already CONFIRMED) paid but callback lost → tick marks it PAID", async () => {
  reset(); const w = world({ status: "CONFIRMED" }); const a1 = (await w.initiate()).merchantTransactionId; dueNow(w);
  when("/pg/v1/status/", statusOf("PAYMENT_SUCCESS", 25000));
  const changed = []; await quiet(() => recon.runPaymentReconTick({ models: w.models, now: T0, onChanged: (o) => changed.push(o) }));
  assert.equal(w.doc().paymentStatus, "PAID"); assert.equal(w.doc().status, "CONFIRMED"); assert.equal(changed.length, 1);
  assert.equal(w.attemptRow(a1).state, "SUCCESS");
});
await test("tick also settles an OLDER attempt that succeeded after a retry", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId; const a2 = (await w.initiate()).merchantTransactionId; dueNow(w);
  when("/pg/v1/status/", (url) => (url.endsWith(a1) ? statusOf("PAYMENT_SUCCESS", 25000) : statusOf("PAYMENT_PENDING", null)));
  await quiet(() => recon.runPaymentReconTick({ models: w.models, now: T0 }));
  assert.equal(w.doc().paymentStatus, "PAID"); assert.equal(w.doc().payment.paidAttemptId, a1); assert.equal(w.attemptRow(a2).state, "PENDING");
});
await test("PhonePe API TIMEOUT during the tick: no change, back-off still advances, error counted", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId; dueNow(w);
  when("/pg/v1/status/", timeout());
  const s = await quiet(() => recon.runPaymentReconTick({ models: w.models, now: T0 }));
  assert.equal(s.errors, 1); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
  assert.equal(w.attemptRow(a1).state, "PENDING"); assert.equal(w.attemptRow(a1).checkCount, 1); assert.ok(w.attemptRow(a1).nextCheckAt > T0);
});
await test("retry limit: after the max checks an unresolved attempt is EXPIRED and no longer polled", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  when("/pg/v1/status/", statusOf("PAYMENT_PENDING", null));
  let now = T0;
  for (let i = 0; i < svc.RECON_MAX_CHECKS + 3; i++) { w.attemptRow(a1).nextCheckAt = now; await quiet(() => recon.runPaymentReconTick({ models: w.models, now })); now = new Date(now.getTime() + 3600_000); }
  assert.equal(w.attemptRow(a1).state, "EXPIRED"); assert.equal(w.attemptRow(a1).checkCount, svc.RECON_MAX_CHECKS);
  assert.equal(calls.filter((c) => c.url.includes("/pg/v1/status/")).length, svc.RECON_MAX_CHECKS);
});
await test("EXPIRED attempt that later succeeds can still be applied (money was taken)", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  w.attemptRow(a1).state = "EXPIRED";
  await apply(w, a1, ok());
  assert.equal(w.doc().paymentStatus, "PAID"); assert.equal(w.attemptRow(a1).state, "SUCCESS");
});
await test("two ticks racing never check the same attempt twice (atomic claim)", async () => {
  reset(); const w = world(); await w.initiate(); dueNow(w);
  when("/pg/v1/status/", statusOf("PAYMENT_PENDING", null));
  const [a, b] = await quiet(() => Promise.all([recon.runPaymentReconTick({ models: w.models, now: T0 }), recon.runPaymentReconTick({ models: w.models, now: T0 })]));
  assert.equal(a.checked + b.checked, 1);
  assert.equal(calls.filter((c) => c.url.includes("/pg/v1/status/")).length, 1);
});
await test("attempts that are FINAL or FAILED are never polled", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId; dueNow(w);
  w.attemptRow(a1).state = "FAILED";
  const s = await quiet(() => recon.runPaymentReconTick({ models: w.models, now: T0 }));
  assert.equal(s.checked, 0);
});

console.log("── P1-7 Admin re-check ───────────────────────");
const routeChain = (method, path) => {
  const layer = adminRouter.stack.find((l) => l.route && l.route.path === path && l.route.methods[method]);
  assert.ok(layer, `route ${method} ${path} registered`);
  return layer.route.stack.map((s) => s.handle);
};
const passes = (mw, user) => { let nextCalled = false, code = null; mw({ user }, { status(c) { code = c; return this; }, json() {} }, () => { nextCalled = true; }); return nextCalled ? 200 : code; };
await test("re-check route: admin + manager allowed; waiter, chef, customer, delivery, anonymous refused", () => {
  const chain = routeChain("post", "/orders/:id/payment/recheck");
  assert.ok(chain.includes(requireManagement), "guarded by requireManagement");
  for (const [role, expect] of [["admin", 200], ["manager", 200], ["waiter", 403], ["chef", 403], ["customer", 403], ["delivery", 403]])
    assert.equal(passes(requireManagement, { role }), expect, role);
  assert.equal(passes(requireManagement, null), 401);
});
await test("the whole admin router sits behind login (protect runs before any route)", () => {
  const first = adminRouter.stack[0]; assert.equal(first.name, "protect"); assert.ok(!first.route);
});
await test("refund + resolve are ADMIN-only (a manager is refused)", () => {
  for (const path of ["/orders/:id/payment/refund", "/orders/:id/payment/resolve"]) {
    assert.ok(routeChain("post", path).includes(requireAdmin), path);
    assert.equal(passes(requireAdmin, { role: "manager" }), 403);
  }
});
await test("viewing the review list/detail is management-only", () => {
  assert.ok(routeChain("get", "/payments/review").includes(requireManagement));
  assert.ok(routeChain("get", "/orders/:id/payment/detail").includes(requireManagement));
});
await test("re-check asks PhonePe directly, verifies amount, records WHO checked, promotes via the normal path", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  when("/pg/v1/status/", statusOf("PAYMENT_SUCCESS", 25000));
  const r = await quiet(() => run(admin.recheckPayment, { models: w.models, params: { id: w.id }, user: adminUser }));
  assert.equal(r.status, 200); assert.equal(w.doc().paymentStatus, "PAID");
  assert.equal(w.attemptRow(a1).checkedBy.name, "Asha"); assert.equal(w.attemptRow(a1).checkedBy.role.length > 0, true);
  assert.ok(calls.some((c) => c.url.includes("/pg/v1/status/")), "a live PhonePe call was made");
});
await test("re-check with a WRONG amount from PhonePe → not paid, flagged", async () => {
  reset(); const w = world(); await w.initiate();
  when("/pg/v1/status/", statusOf("PAYMENT_SUCCESS", 9900));
  await quiet(() => run(admin.recheckPayment, { models: w.models, params: { id: w.id }, user: managerUser }));
  assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.doc().paymentRecon.reason, "AMOUNT_MISMATCH");
});
await test("re-check when PhonePe times out → reports the error, changes nothing", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  when("/pg/v1/status/", timeout());
  const r = await quiet(() => run(admin.recheckPayment, { models: w.models, params: { id: w.id }, user: adminUser }));
  assert.equal(r.status, 200); assert.ok(r.json.attempts[0].error); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
  assert.equal(w.attemptRow(a1).state, "PENDING");
});
await test("re-check on an order with nothing pending → 409; unknown order → 404", async () => {
  reset(); const w = world();
  assert.equal((await quiet(() => run(admin.recheckPayment, { models: w.models, params: { id: w.id }, user: adminUser }))).status, 409);
  assert.equal((await quiet(() => run(admin.recheckPayment, { models: w.models, params: { id: "aaaaaaaaaaaaaaaaaaaaaaaa" }, user: adminUser }))).status, 404);
});

console.log("── P1-8 amount mismatch ──────────────────────");
await test("AMOUNT_MISMATCH: never PAID, never promoted to the kitchen, visible in Admin with amounts", async () => {
  reset(); const w = world({ status: "AWAITING_PAYMENT", paymentDeadline: new Date(Date.now() + 600_000) });
  const a1 = (await w.initiate()).merchantTransactionId;
  await quiet(() => apply(w, a1, ok(10000)));
  assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.doc().status, "AWAITING_PAYMENT");
  const after = await (await import("../services/payFirstService.js")).afterPaymentApplied({ models: w.models, order: w.doc() });
  assert.equal(after.promoted, false);
  const d = await recon.getOrderPaymentDetail({ models: w.models, orderId: w.id });
  assert.equal(d.expected, 25000); assert.equal(d.attempts[0].paidAmount, 10000); assert.equal(d.attempts[0].amount, 25000);
  assert.equal(d.order.recon.reason, "AMOUNT_MISMATCH"); assert.equal(d.attempts[0].canRefund, true);
});
await test("manual resolution needs a note, records who, and never marks paid or changes status", async () => {
  reset(); const w = world({ status: "AWAITING_PAYMENT" });
  const a1 = (await w.initiate()).merchantTransactionId; await quiet(() => apply(w, a1, ok(10000)));
  const bad = await run(admin.resolvePaymentReview, { models: w.models, params: { id: w.id }, body: { note: "ok" }, user: adminUser });
  assert.equal(bad.status, 400);
  const good = await quiet(() => run(admin.resolvePaymentReview, { models: w.models, params: { id: w.id }, body: { note: "Refunded Rs 100 in PhonePe dashboard" }, user: adminUser }));
  assert.equal(good.status, 200);
  assert.equal(w.doc().paymentRecon.status, "RESOLVED"); assert.equal(w.doc().paymentRecon.resolvedBy.name, "Asha");
  assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.doc().status, "AWAITING_PAYMENT");
  assert.equal((await run(admin.resolvePaymentReview, { models: w.models, params: { id: w.id }, body: { note: "again again" }, user: adminUser })).status, 409);
});

console.log("── P1-4 refunds ──────────────────────────────");
const refundWorld = async () => {
  const w = world({ status: "CANCELLED" });
  const a1 = (await w.initiate()).merchantTransactionId; await quiet(() => apply(w, a1, ok()));
  return { w, a1 };
};
await test("refund of a live order's own payment is refused", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId; await apply(w, a1, ok());
  await assert.rejects(recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "customer asked", actor: adminUser }), /live order/);
  assert.equal(refundCalls().length, 0);
});
await test("a reason is mandatory; an attempt that never succeeded cannot be refunded", async () => {
  reset(); const { w, a1 } = await refundWorld();
  await assert.rejects(recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "x", actor: adminUser }), /reason/);
  const w2 = world(); const p = (await w2.initiate()).merchantTransactionId;
  await assert.rejects(recon.requestRefund({ models: w2.models, orderId: w2.id, attemptId: p, reason: "valid reason", actor: adminUser }), /verified successful/);
});
await test("refund: stored REQUESTED → PENDING after PhonePe accepts; full verified amount; recon → REFUND_REQUESTED", async () => {
  reset(); const { w, a1 } = await refundWorld();
  when("/pg/v1/refund", { success: true, code: "PAYMENT_SUCCESS" });
  const rf = await quiet(() => recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "Late payment after cancel", actor: adminUser }));
  assert.equal(rf.state, "PENDING"); assert.equal(rf.amount, 25000); assert.equal(rf.requestedBy.name, "Asha");
  assert.equal(refundCalls().length, 1);
  const body = JSON.parse(Buffer.from(refundCalls()[0].body.request, "base64").toString());
  assert.equal(body.originalTransactionId, a1); assert.equal(body.amount, 25000); assert.equal(body.merchantTransactionId, rf.merchantRefundId);
  assert.equal(w.doc().paymentRecon.status, "REFUND_REQUESTED");
});
await test("DUPLICATE refund requests: second (and a racing pair) are refused — PhonePe is called once", async () => {
  reset(); const { w, a1 } = await refundWorld();
  when("/pg/v1/refund", { success: true, code: "PAYMENT_SUCCESS" });
  const res = await quiet(() => Promise.allSettled([
    recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "first click here", actor: adminUser }),
    recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "second click here", actor: adminUser }),
  ]));
  assert.equal(res.filter((r) => r.status === "fulfilled").length, 1);
  const rej = res.find((r) => r.status === "rejected"); assert.equal(rej.reason.statusCode, 409);
  assert.equal(refundCalls().length, 1); assert.equal(w.PaymentRefund.docs.length, 1);
  await assert.rejects(recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "third click here", actor: adminUser }), (e) => e.statusCode === 409);
});
await test("refund STATUS verification: PENDING → COMPLETED from PhonePe's answer; recon → REFUNDED; COMPLETED is final", async () => {
  reset(); const { w, a1 } = await refundWorld();
  when("/pg/v1/refund", { success: true, code: "PAYMENT_SUCCESS" });
  const rf = await quiet(() => recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "Late payment after cancel", actor: adminUser }));
  when("/pg/v1/status/", statusOf("PAYMENT_PENDING", null));
  assert.equal((await recon.refreshRefund({ models: w.models, merchantRefundId: rf.merchantRefundId })).refund.state, "PENDING");
  routes = []; when("/pg/v1/status/", statusOf("PAYMENT_SUCCESS", 25000));
  assert.equal((await recon.refreshRefund({ models: w.models, merchantRefundId: rf.merchantRefundId })).refund.state, "COMPLETED");
  assert.equal(w.doc().paymentRecon.status, "REFUNDED");
  routes = []; when("/pg/v1/status/", statusOf("PAYMENT_ERROR", null));
  assert.equal((await recon.refreshRefund({ models: w.models, merchantRefundId: rf.merchantRefundId })).refund.state, "COMPLETED", "cannot regress");
});
await test("refund FAILED frees the attempt: a new refund (new id) is allowed afterwards", async () => {
  reset(); const { w, a1 } = await refundWorld();
  when("/pg/v1/refund", { success: true, code: "PAYMENT_SUCCESS" });
  const rf = await quiet(() => recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "Late payment after cancel", actor: adminUser }));
  when("/pg/v1/status/", statusOf("PAYMENT_ERROR", null));
  await recon.refreshRefund({ models: w.models, merchantRefundId: rf.merchantRefundId });
  assert.equal(w.PaymentRefund.docs[0].state, "FAILED"); assert.equal(w.doc().paymentRecon.status, "OPEN");
  await new Promise((r) => setTimeout(r, 3));
  const rf2 = await quiet(() => recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "retry the refund", actor: adminUser }));
  assert.notEqual(rf2.merchantRefundId, rf.merchantRefundId); assert.equal(w.PaymentRefund.docs.length, 2);
});
await test("PhonePe REFUSES the refund (4xx) → FAILED immediately, attempt freed", async () => {
  reset(); const { w, a1 } = await refundWorld();
  when("/pg/v1/refund", () => Object.assign(new Error("bad"), { response: { status: 400, data: {} } }));
  await assert.rejects(quiet(() => recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "Late payment after cancel", actor: adminUser })), (e) => e.statusCode === 422);
  assert.equal(w.PaymentRefund.docs[0].state, "FAILED"); assert.equal(w.PaymentRefund.docs[0].activeKey, null);
});
await test("refund call TIMES OUT (outcome unknown) → stays REQUESTED and BLOCKS a second payout", async () => {
  reset(); const { w, a1 } = await refundWorld();
  when("/pg/v1/refund", timeout());
  await assert.rejects(quiet(() => recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "Late payment after cancel", actor: adminUser })), (e) => e.statusCode === 502);
  assert.equal(w.PaymentRefund.docs[0].state, "REQUESTED");
  await assert.rejects(recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "try again please", actor: adminUser }), (e) => e.statusCode === 409);
  assert.equal(refundCalls().length, 1);
  await assert.rejects(recon.resolveReview({ models: w.models, orderId: w.id, note: "closing it anyway", actor: adminUser }), /in progress/);
});
await test("tick settles an open refund through PhonePe's refund status", async () => {
  reset(); const { w, a1 } = await refundWorld();
  when("/pg/v1/refund", { success: true, code: "PAYMENT_SUCCESS" });
  await quiet(() => recon.requestRefund({ models: w.models, orderId: w.id, attemptId: a1, reason: "Late payment after cancel", actor: adminUser }));
  w.PaymentRefund.docs[0].nextCheckAt = T0; w.PaymentAttempt.docs.forEach((a) => { a.nextCheckAt = null; });
  when("/pg/v1/status/", statusOf("PAYMENT_SUCCESS", 25000));
  const s = await quiet(() => recon.runPaymentReconTick({ models: w.models, now: T0 }));
  assert.equal(s.refundsChecked, 1); assert.equal(w.PaymentRefund.docs[0].state, "COMPLETED");
});
await test("admin refund endpoint: only for an order's own refund; creates exactly one", async () => {
  reset(); const { w, a1 } = await refundWorld();
  when("/pg/v1/refund", { success: true, code: "PAYMENT_SUCCESS" });
  const r = await quiet(() => run(admin.startRefund, { models: w.models, params: { id: w.id }, body: { attemptId: a1, reason: "Late payment after cancel" }, user: adminUser, headers: { host: "api.test" } }));
  assert.equal(r.status, 201); assert.equal(r.json.refund.state, "PENDING");
  const other = world();
  const bad = await run(admin.checkRefund, { models: other.models, params: { id: other.id, refundId: r.json.refund.merchantRefundId }, user: adminUser });
  assert.equal(bad.status, 404);
});

console.log("── review list: every order an Admin must look at ─");
const listIds = async (w, opts = {}) => (await recon.listPaymentReviews({ models: w.models, ...opts }));
const ageAttempt = (w, id, ms) => { w.attemptRow(id).createdAt = new Date(Date.now() - ms); };
await test("AMOUNT_MISMATCH on an UNPAID, not-delivered order is listed (it is not an invoice) with full order data", async () => {
  reset(); const w = world({ status: "CONFIRMED", items: [{ name: "Veg Thali", qty: 1, price: 100 }, { name: "Cold Coffee", qty: 1, price: 150 }] }); const a1 = (await w.initiate()).merchantTransactionId;
  await quiet(() => apply(w, a1, ok(10000)));
  const l = await listIds(w);
  assert.equal(l.length, 1); assert.equal(l[0].reviewKind, "FLAGGED"); assert.equal(l[0].paymentRecon.reason, "AMOUNT_MISMATCH");
  assert.equal(l[0].paymentStatus, "PENDING_VERIFICATION"); assert.equal(l[0].items.length, 2); assert.equal(l[0].total, 250);
});
await test("late order is listed once; RESOLVED ones only when asked for", async () => {
  reset(); const w = world({ status: "CANCELLED" }); const a1 = (await w.initiate()).merchantTransactionId; await quiet(() => apply(w, a1, ok()));
  assert.equal((await listIds(w)).length, 1);
  await quiet(() => recon.resolveReview({ models: w.models, orderId: w.id, note: "Handled in the PhonePe dashboard", actor: adminUser }));
  assert.equal((await listIds(w)).length, 0);
  assert.equal((await listIds(w, { includeResolved: true })).length, 1);
});
await test("UNCONFIRMED: unpaid order whose PhonePe attempt is still PENDING after 15 min (callback lost) is listed", async () => {
  reset(); const w = world({ status: "CONFIRMED" }); const a1 = (await w.initiate()).merchantTransactionId;
  assert.equal((await listIds(w)).length, 0, "a fresh attempt is still being paid - not listed");
  ageAttempt(w, a1, 20 * 60_000);
  const l = await listIds(w);
  assert.equal(l.length, 1); assert.equal(l[0].reviewKind, "UNCONFIRMED"); assert.equal(l[0].orderId, "ORD-7");
});
await test("UNCONFIRMED: an EXPIRED attempt is listed; a FAILED one, a PAID order and a CANCELLED order are not", async () => {
  reset(); const w = world({ status: "CONFIRMED" }); const a1 = (await w.initiate()).merchantTransactionId;
  w.attemptRow(a1).state = "EXPIRED"; assert.equal((await listIds(w)).length, 1);
  w.attemptRow(a1).state = "FAILED"; assert.equal((await listIds(w)).length, 0);
  w.attemptRow(a1).state = "EXPIRED"; w.doc().paymentStatus = "PAID"; assert.equal((await listIds(w)).length, 0);
  w.doc().paymentStatus = "PENDING_VERIFICATION"; w.doc().status = "CANCELLED"; assert.equal((await listIds(w)).length, 0);
});
await test("UNCONFIRMED: attempts older than the one-week look-back are not listed", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId; ageAttempt(w, a1, 8 * 24 * 3600_000);
  assert.equal((await listIds(w)).length, 0);
});
await test("a flagged order that ALSO has an old pending attempt appears once (FLAGGED wins)", async () => {
  reset(); const w = world({ status: "CONFIRMED" }); const a1 = (await w.initiate()).merchantTransactionId; const a2 = (await w.initiate()).merchantTransactionId;
  await quiet(() => apply(w, a1, ok(10000))); ageAttempt(w, a2, 30 * 60_000);
  const l = await listIds(w); assert.equal(l.length, 1); assert.equal(l[0].reviewKind, "FLAGGED");
});
await test("an unconfirmed order can be re-checked straight from the list (PhonePe says paid -> PAID, drops off the list)", async () => {
  reset(); const w = world({ status: "CONFIRMED" }); const a1 = (await w.initiate()).merchantTransactionId; ageAttempt(w, a1, 20 * 60_000);
  assert.equal((await listIds(w)).length, 1);
  when("/pg/v1/status/", statusOf("PAYMENT_SUCCESS", 25000));
  await quiet(() => run(admin.recheckPayment, { models: w.models, params: { id: w.id }, user: managerUser }));
  assert.equal(w.doc().paymentStatus, "PAID"); assert.equal((await listIds(w)).length, 0);
});
await test("GET /payments/review: 200 for a manager with { orders }; guarded by requireManagement (waiter 403)", async () => {
  reset(); const w = world({ status: "CONFIRMED" }); const a1 = (await w.initiate()).merchantTransactionId; await quiet(() => apply(w, a1, ok(10000)));
  const r = await run(admin.getPaymentReviews, { models: w.models, query: {}, user: managerUser });
  assert.equal(r.status, 200); assert.equal(r.json.orders.length, 1); assert.equal(r.json.orders[0].reviewKind, "FLAGGED");
  assert.ok(routeChain("get", "/payments/review").includes(requireManagement)); assert.equal(passes(requireManagement, { role: "waiter" }), 403);
});

console.log("── regression: existing behaviour kept ───────");
await test("normal single attempt still settles exactly as before", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  await quiet(() => callback(w, a1));
  assert.equal(w.doc().paymentStatus, "PAID"); assert.equal(w.doc().payment.state, "SUCCESS");
  assert.equal(w.doc().payment.paidAttemptId, a1); assert.equal(w.attemptRow(a1).role, "PRIMARY");
  assert.equal(w.doc().paymentRecon.reason, "");
});
await test("FAILED attempt leaves the order payable by cash / retry", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId;
  await quiet(() => callback(w, a1, "PAYMENT_ERROR", 25000));
  assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.attemptRow(a1).state, "FAILED");
});
await test("orders without attempt rows (legacy) still work through Order.payment", async () => {
  reset(); const w = world({ payment: { provider: "PHONEPE", merchantTransactionId: "Tlegacy1", amount: 25000, state: "PENDING" } });
  const r = await apply(w, "Tlegacy1", ok());
  assert.equal(r.changed, true); assert.equal(w.doc().paymentStatus, "PAID");
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
