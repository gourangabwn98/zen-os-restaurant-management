// test/phonePeWebhook.test.js
// ─────────────────────────────────────────────────────────────────────────────
// PhonePe Standard Checkout V2 webhook + status + refund handling.
// No network, no DB: axios is stubbed, Orders live in test/fakeMongo.js.
//   node test/phonePeWebhook.test.js
// ─────────────────────────────────────────────────────────────────────────────
import assert from "node:assert/strict";
import crypto from "node:crypto";
import axios from "axios";

process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";
process.env.PHONEPE_API_VERSION = "V2";
process.env.PHONEPE_ENV = "SANDBOX";
process.env.PHONEPE_MERCHANT_ID = "TESTMERCHANT";
process.env.PHONEPE_CLIENT_ID = "cid";
process.env.PHONEPE_CLIENT_SECRET = "csecret";
process.env.PHONEPE_CLIENT_VERSION = "1";
process.env.PHONEPE_WEBHOOK_USERNAME = "hk_hook_user";
process.env.PHONEPE_WEBHOOK_PASSWORD = "hk_hook_pass123";

const svc = await import("../services/paymentService.js");
const { phonePeWebhook, phonePeOrderStatus } = await import("../controllers/paymentController.js");
const { FakeModel } = await import("./fakeMongo.js");

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok - ${name}`); }
  catch (err) { failed++; console.error(`  FAIL - ${name}\n         ${err.stack || err.message}`); }
};
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const GOOD_AUTH = sha("hk_hook_user:hk_hook_pass123");

// ── axios stub: records calls, answers from `script` ────────────────────────
let calls = [];
let script = {};
const reply = (url) => {
  for (const [frag, v] of Object.entries(script)) {
    if (url.includes(frag)) { if (v instanceof Error) throw v; return { data: typeof v === "function" ? v() : v }; }
  }
  throw new Error(`unscripted ${url}`);
};
axios.post = async (url, body) => { calls.push({ method: "post", url, body }); return reply(url); };
axios.request = async (cfg) => { calls.push({ method: cfg.method, url: cfg.url, data: cfg.data, headers: cfg.headers }); return reply(cfg.url); };
const statusCalls = () => calls.filter((c) => c.url.includes("/order/") && c.url.includes("/status"));
const TOKEN = { access_token: "tok-1", expires_at: Math.floor(Date.now() / 1000) + 3600 };
const reset = () => { calls = []; script = { "/v1/oauth/token": TOKEN }; svc._resetPhonePeTokenCache(); };

// ── fake world ──────────────────────────────────────────────────────────────
const MTID = "Tabc123";
const makeOrders = (over = {}) => {
  const Order = new FakeModel("Order");
  const PaymentAttempt = new FakeModel("PaymentAttempt", { unique: [["merchantTransactionId"]] });
  const PaymentRefund = new FakeModel("PaymentRefund", { unique: [["merchantRefundId"], ["activeKey"]] });
  const o = Order._insert({
    orderId: "ORD-1", status: "CONFIRMED", orderType: "TAKEAWAY", total: 250, paymentStatus: "PENDING_VERIFICATION",
    payment: { provider: "PHONEPE", merchantTransactionId: MTID, amount: 25000, state: "PENDING" }, ...over,
  });
  PaymentAttempt._insert({ order: o._id, merchantTransactionId: MTID, amount: 25000, state: "PENDING", checkCount: 0 });
  const models = { Order, PaymentAttempt, PaymentRefund };
  return { Order, models, id: o._id, get: () => Order.docs.find((d) => d._id === o._id) };
};
const call = async (handler, { headers = {}, body, params = {}, models }) => {
  const req = { models, tenantKey: "t", body, params, get: (h) => headers[h] ?? headers[h.toLowerCase()] };
  let out = { status: 200, json: null };
  const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
  await handler(req, res);
  return out;
};
const hook = (models, event, payload, auth = GOOD_AUTH) =>
  call(phonePeWebhook, { models, headers: auth === null ? {} : { Authorization: auth }, body: { event, payload } });
const completed = (extra = {}) => ({ merchantOrderId: MTID, merchantId: "TESTMERCHANT", state: "COMPLETED", amount: 25000, ...extra });
const quiet = async (fn) => { const l = console.log, e = console.error; console.log = () => {}; console.error = () => {}; try { return await fn(); } finally { console.log = l; console.error = e; } };

console.log("── configuration ─────────────────────────────");
await test("V2 is opt-in: unset → V1, V2 → configured by client id/secret", () => {
  assert.equal(svc.phonePeApiVersion(), "V2");
  assert.equal(svc.isPhonePeConfigured(), true);
  const keep = process.env.PHONEPE_API_VERSION;
  delete process.env.PHONEPE_API_VERSION;
  assert.equal(svc.phonePeApiVersion(), "V1");
  assert.equal(svc.isPhonePeConfigured(), false, "V1 needs the salt key, which is not set here");
  process.env.PHONEPE_API_VERSION = keep;
});

console.log("── webhook authentication ────────────────────");
await test("1. valid auth (hex digest) accepted; prefix/case tolerated", () => {
  assert.equal(svc.verifyWebhookAuth(GOOD_AUTH), true);
  assert.equal(svc.verifyWebhookAuth(GOOD_AUTH.toUpperCase()), true);
  assert.equal(svc.verifyWebhookAuth(`SHA256 ${GOOD_AUTH}`), true);
});
await test("2. wrong auth → 401, DB untouched, no PhonePe call", async () => {
  reset(); const w = makeOrders();
  const r = await quiet(() => hook(w.models, "checkout.order.completed", completed(), sha("x:y")));
  assert.equal(r.status, 401); assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION"); assert.equal(calls.length, 0);
});
await test("3. missing Authorization → 401", async () => {
  reset(); const w = makeOrders();
  assert.equal((await quiet(() => hook(w.models, "checkout.order.completed", completed(), null))).status, 401);
});
await test("   plain username:password (not hashed) is rejected", () => {
  assert.equal(svc.verifyWebhookAuth("hk_hook_user:hk_hook_pass123"), false);
});
await test("   no webhook credentials configured → nothing authenticates", () => {
  const u = process.env.PHONEPE_WEBHOOK_USERNAME; delete process.env.PHONEPE_WEBHOOK_USERNAME;
  assert.equal(svc.verifyWebhookAuth(GOOD_AUTH), false);
  process.env.PHONEPE_WEBHOOK_USERNAME = u;
});

console.log("── payment outcomes (always re-verified) ─────");
await test("4. success: status API says COMPLETED + amount matches → PAID", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "COMPLETED", amount: 25000, paymentDetails: [{ transactionId: "OM99" }] };
  const r = await quiet(() => hook(w.models, "checkout.order.completed", completed()));
  assert.equal(r.status, 200);
  const o = w.get();
  assert.equal(o.paymentStatus, "PAID"); assert.equal(o.paymentMethod, "Online");
  assert.equal(o.payment.state, "SUCCESS"); assert.equal(o.payment.phonepeTransactionId, "OM99");
  assert.equal(statusCalls().length, 1, "outcome came from the status API");
  assert.match(statusCalls()[0].headers.Authorization, /^O-Bearer tok-1$/);
});
await test("   legacy pg.order.completed accepted too", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "COMPLETED", amount: 25000 };
  await quiet(() => hook(w.models, "pg.order.completed", completed()));
  assert.equal(w.get().paymentStatus, "PAID");
});
await test("   FORGED success: webhook says COMPLETED, PhonePe says PENDING → NOT paid", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "PENDING", amount: 25000 };
  await quiet(() => hook(w.models, "checkout.order.completed", completed()));
  assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.get().payment.state, "PENDING");
});
await test("5. failed: attempt FAILED, order stays unpaid (retry/cash still work)", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "FAILED", amount: 25000 };
  await quiet(() => hook(w.models, "checkout.order.failed", completed({ state: "FAILED" })));
  assert.equal(w.get().payment.state, "FAILED"); assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION");
});
await test("6. pending: stays PENDING, not paid", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "PENDING" };
  const r = await quiet(() => hook(w.models, "pg.order.failed", completed()));
  assert.equal(r.status, 200); assert.equal(w.get().payment.state, "PENDING"); assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION");
});
await test("7. wrong amount → AMOUNT_MISMATCH, never PAID", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "COMPLETED", amount: 100 };
  await quiet(() => hook(w.models, "checkout.order.completed", completed({ amount: 100 })));
  assert.equal(w.get().payment.state, "AMOUNT_MISMATCH"); assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION");
});
await test("   order total edited after the attempt began → not paid", async () => {
  reset(); const w = makeOrders({ total: 300 });
  script["/status"] = { state: "COMPLETED", amount: 25000 };
  await quiet(() => hook(w.models, "checkout.order.completed", completed()));
  assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.get().payment.state, "AMOUNT_MISMATCH");
});
await test("8. unknown merchant order id → 200, nothing changes, PhonePe not called", async () => {
  reset(); const w = makeOrders();
  const r = await quiet(() => hook(w.models, "checkout.order.completed", completed({ merchantOrderId: "Tother999" })));
  assert.equal(r.status, 200); assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION"); assert.equal(statusCalls().length, 0);
});
await test("   merchantId of a different account → ignored", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "COMPLETED", amount: 25000 };
  const r = await quiet(() => hook(w.models, "checkout.order.completed", completed({ merchantId: "SOMEONEELSE" })));
  assert.equal(r.status, 200); assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION"); assert.equal(statusCalls().length, 0);
});
await test("9. duplicate webhook: second delivery is a no-op (no 2nd PhonePe call)", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "COMPLETED", amount: 25000 };
  await quiet(() => hook(w.models, "checkout.order.completed", completed()));
  const paidAt = w.get().paidAt;
  const r = await quiet(() => hook(w.models, "checkout.order.completed", completed()));
  assert.equal(r.status, 200); assert.equal(statusCalls().length, 1); assert.equal(w.get().paidAt, paidAt);
});
await test("   late FAILED after SUCCESS cannot un-pay (out-of-order)", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "COMPLETED", amount: 25000 };
  await quiet(() => hook(w.models, "checkout.order.completed", completed()));
  script["/status"] = { state: "FAILED", amount: 25000 };
  await quiet(() => hook(w.models, "checkout.order.failed", completed({ state: "FAILED" })));
  assert.equal(w.get().paymentStatus, "PAID"); assert.equal(w.get().payment.state, "SUCCESS");
});
await test("   delayed success after an earlier FAILED still applies (money was taken)", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "FAILED" };
  await quiet(() => hook(w.models, "checkout.order.failed", completed({ state: "FAILED" })));
  script["/status"] = { state: "COMPLETED", amount: 25000 };
  await quiet(() => hook(w.models, "checkout.order.completed", completed()));
  assert.equal(w.get().paymentStatus, "PAID");
});

console.log("── payload validation ────────────────────────");
await test("10. invalid payloads → 400", async () => {
  reset(); const w = makeOrders();
  for (const body of [null, "str", [], {}, { event: "checkout.order.completed" },
    { event: "checkout.order.completed", payload: {} }, { event: "checkout.order.completed", payload: { merchantOrderId: "../x y" } }]) {
    const r = await quiet(() => call(phonePeWebhook, { models: w.models, headers: { Authorization: GOOD_AUTH }, body }));
    assert.equal(r.status, 400, JSON.stringify(body));
  }
  assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION");
});
await test("   irrelevant event types are acked and never treated as payment", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "COMPLETED", amount: 25000 };
  for (const ev of ["pg.settlement.completed", "checkout.order.pending", "CHECKOUT.ORDER.COMPLETED", "x"]) {
    const r = await quiet(() => hook(w.models, ev, completed()));
    assert.equal(r.status, 200);
  }
  assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION"); assert.equal(calls.length, 0);
});
await test("   parseWebhookEvent classifies the six supported events", () => {
  for (const e of svc.ORDER_WEBHOOK_EVENTS) assert.equal(svc.parseWebhookEvent({ event: e, payload: { merchantOrderId: "A1" } }).kind, "ORDER");
  for (const e of svc.REFUND_WEBHOOK_EVENTS) assert.equal(svc.parseWebhookEvent({ event: e, payload: { merchantRefundId: "R1", originalMerchantOrderId: "A1" } }).kind, "REFUND");
});

console.log("── PhonePe API trouble ───────────────────────");
await test("11. status API timeout → 503 (PhonePe will retry), order untouched", async () => {
  reset(); const w = makeOrders();
  script["/status"] = Object.assign(new Error("timeout of 10000ms exceeded"), { code: "ECONNABORTED" });
  const r = await quiet(() => hook(w.models, "checkout.order.completed", completed()));
  assert.equal(r.status, 503); assert.equal(w.get().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.get().payment.state, "PENDING");
});
await test("    …and the redelivery succeeds once PhonePe is back", async () => {
  reset(); const w = makeOrders();
  script["/status"] = Object.assign(new Error("boom"), { code: "ECONNABORTED" });
  await quiet(() => hook(w.models, "checkout.order.completed", completed()));
  script["/status"] = { state: "COMPLETED", amount: 25000 };
  assert.equal((await quiet(() => hook(w.models, "checkout.order.completed", completed()))).status, 200);
  assert.equal(w.get().paymentStatus, "PAID");
});
await test("    OAuth token is fetched once and cached across calls", async () => {
  reset();
  script["/status"] = { state: "PENDING" };
  const w = makeOrders();
  await quiet(() => hook(w.models, "pg.order.failed", completed()));
  await quiet(() => hook(w.models, "pg.order.failed", completed()));
  assert.equal(calls.filter((c) => c.url.includes("oauth/token")).length, 1);
});
await test("    webhook returns 503 while V1 is active", async () => {
  const keep = process.env.PHONEPE_API_VERSION; process.env.PHONEPE_API_VERSION = "V1";
  const r = await quiet(() => hook(makeOrders().models, "checkout.order.completed", completed()));
  process.env.PHONEPE_API_VERSION = keep; assert.equal(r.status, 503);
});

console.log("── refunds ───────────────────────────────────");
const refundPayload = (extra = {}) => ({ merchantId: "TESTMERCHANT", merchantRefundId: "RF1", originalMerchantOrderId: MTID, amount: 25000, state: "COMPLETED", ...extra });
const refunds = (w) => w.models.PaymentRefund.docs;
await test("12. refund completed: verified via refund-status API and recorded; paymentStatus untouched", async () => {
  reset(); const w = makeOrders({ paymentStatus: "PAID" });
  script["/refund/"] = { state: "COMPLETED", amount: 25000 };
  const r = await quiet(() => hook(w.models, "pg.refund.completed", refundPayload()));
  assert.equal(r.status, 200);
  assert.equal(refunds(w).length, 1); assert.equal(refunds(w)[0].state, "COMPLETED"); assert.equal(refunds(w)[0].source, "DASHBOARD");
  assert.equal(w.get().paymentStatus, "PAID");
});
await test("    refund failed recorded; a forged 'completed' that PhonePe denies is not trusted", async () => {
  reset(); const w = makeOrders({ paymentStatus: "PAID" });
  script["/refund/"] = { state: "FAILED", amount: 25000 };
  await quiet(() => hook(w.models, "pg.refund.completed", refundPayload()));
  assert.equal(refunds(w)[0].state, "FAILED");
});
await test("    duplicate / late refund webhook cannot downgrade a COMPLETED refund", async () => {
  reset(); const w = makeOrders({ paymentStatus: "PAID" });
  script["/refund/"] = { state: "COMPLETED", amount: 25000 };
  await quiet(() => hook(w.models, "pg.refund.completed", refundPayload()));
  script["/refund/"] = { state: "PENDING", amount: 25000 };
  await quiet(() => hook(w.models, "pg.refund.failed", refundPayload()));
  assert.equal(refunds(w).length, 1); assert.equal(refunds(w)[0].state, "COMPLETED");
});
await test("    refund for an unknown order → 200, nothing written", async () => {
  reset(); const w = makeOrders();
  const r = await quiet(() => hook(w.models, "pg.refund.completed", refundPayload({ originalMerchantOrderId: "Tnope" })));
  assert.equal(r.status, 200); assert.equal(refunds(w).length, 0);
});

console.log("── frontend redirect ≠ payment ───────────────");
await test("13. return-URL status poll with PhonePe still PENDING → not paid", async () => {
  reset(); const w = makeOrders();
  script["/status"] = { state: "PENDING" };
  const req = { models: w.models, tenantKey: "t", params: { orderId: w.id }, headers: {}, get: () => "" , user: null };
  // assertCanViewOrder needs a viewer — a staff user stands in for the customer here.
  req.user = { role: "admin", _id: "u1" };
  let out; const res = { status() { return this; }, json(j) { out = j; } };
  await quiet(() => phonePeOrderStatus(req, res));
  assert.equal(out.paymentStatus, "PENDING_VERIFICATION"); assert.equal(out.paymentState, "PENDING");
});
await test("    and when PhonePe is unreachable, the poll reports unpaid (never assumes success)", async () => {
  reset(); const w = makeOrders();
  script["/status"] = new Error("network down");
  const req = { models: w.models, tenantKey: "t", params: { orderId: w.id }, headers: {}, get: () => "", user: { role: "admin", _id: "u1" } };
  let out; const res = { status() { return this; }, json(j) { out = j; } };
  await quiet(() => phonePeOrderStatus(req, res));
  assert.equal(out.paymentStatus, "PENDING_VERIFICATION");
});

console.log("── V2 request shape ──────────────────────────");
await test("initiate: amount re-derived from order.total, PG_CHECKOUT, no client amount, no callbackUrl", async () => {
  reset();
  script["/checkout/v2/pay"] = { orderId: "OM1", state: "PENDING", redirectUrl: "https://mercury-uat.phonepe.com/transact/x" };
  const order = { _id: "o1", total: 123.45, paymentStatus: "PENDING_VERIFICATION", save: async () => {} };
  const r = await svc.initiatePhonePePayment({ order, redirectUrl: "https://app/order/o1?payment=phonepe", callbackUrl: "https://x/cb" });
  const body = calls.find((c) => c.url.endsWith("/checkout/v2/pay")).data;
  assert.equal(body.amount, 12345); assert.equal(body.paymentFlow.type, "PG_CHECKOUT");
  assert.equal(body.merchantOrderId, r.merchantTransactionId); assert.equal(body.paymentFlow.merchantUrls.redirectUrl, "https://app/order/o1?payment=phonepe");
  assert.equal(JSON.stringify(body).includes("/cb"), false);
  assert.equal(order.payment.state, "PENDING"); assert.equal(order.paymentStatus, "PENDING_VERIFICATION");
  assert.equal(r.redirectUrl, "https://mercury-uat.phonepe.com/transact/x");
});
await test("secrets never appear in any thrown error text", async () => {
  reset(); script["/status"] = new Error("down");
  const w = makeOrders();
  try { await svc.fetchPhonePeStatus({ order: w.get() }); assert.fail("should throw"); }
  catch (e) { for (const s of ["csecret", "hk_hook_pass123", GOOD_AUTH]) assert.equal(String(e.message).includes(s), false); }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
