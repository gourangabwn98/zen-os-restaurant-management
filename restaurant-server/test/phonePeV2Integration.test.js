// test/phonePeV2Integration.test.js
// ─────────────────────────────────────────────────────────────────────────────
// PhonePe Standard Checkout V2 against PhonePe's PUBLISHED contract (developer.phonepe.com,
// read 2026-12-23): hosts, OAuth token, create-payment, order status, webhook auth + events,
// refunds, polling schedule — plus the safeguards that must survive V2 (attempts, late /
// duplicate payment, nothing unpaid reaching the kitchen).
//
// EVERYTHING HERE IS MOCKED: axios is stubbed and no request leaves the process. A pass proves
// the code follows the documentation as we read it — NOT that PhonePe behaves that way. Items
// that need the real PhonePe Sandbox are listed in docs/phonepe-integration/PHONEPE_V2_PRODUCTION_DEPLOYMENT.md.
//   node test/phonePeV2Integration.test.js
// ─────────────────────────────────────────────────────────────────────────────
import assert from "node:assert/strict";
import crypto from "node:crypto";
import axios from "axios";

// Fake, test-only credential values (never real ones).
const CLIENT_ID = "TEST-CLIENT-ID", CLIENT_SECRET = "test-client-secret-VALUE-1234", CLIENT_VERSION = "1";
const HOOK_USER = "hook_user_test", HOOK_PASS = "hook-pass-VALUE-abcdefghijkl";
Object.assign(process.env, {
  JWT_SECRET: "t", NODE_ENV: "test", PHONEPE_API_VERSION: "V2", PHONEPE_ENV: "SANDBOX",
  PHONEPE_CLIENT_ID: CLIENT_ID, PHONEPE_CLIENT_SECRET: CLIENT_SECRET, PHONEPE_CLIENT_VERSION: CLIENT_VERSION,
  PHONEPE_WEBHOOK_USERNAME: HOOK_USER, PHONEPE_WEBHOOK_PASSWORD: HOOK_PASS,
});
delete process.env.PHONEPE_MERCHANT_ID; delete process.env.PHONEPE_SALT_KEY;

const svc = await import("../services/paymentService.js");
const recon = await import("../services/paymentReconService.js");
const ctl = await import("../controllers/paymentController.js");
const { FakeModel } = await import("./fakeMongo.js");

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok - ${name}`); }
  catch (err) { failed++; console.error(`  FAIL - ${name}\n         ${err.stack || err.message}`); }
};
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const HOOK_AUTH = sha(`${HOOK_USER}:${HOOK_PASS}`);

// ── axios stub ──────────────────────────────────────────────────────────────
let calls = []; let routes = []; let logs = [];
const when = (frag, reply) => routes.unshift({ frag, reply });
const answer = (rec) => {
  calls.push(rec);
  const r = routes.find((x) => rec.url.includes(x.frag));
  if (!r) throw new Error(`unscripted ${rec.method} ${rec.url}`);
  const v = typeof r.reply === "function" ? r.reply(rec) : r.reply;
  if (v instanceof Error) throw v;
  return { data: v };
};
axios.post = async (url, body, cfg) => answer({ method: "POST", url, body, headers: cfg?.headers || {}, timeout: cfg?.timeout });
axios.request = async (c) => answer({ method: String(c.method).toUpperCase(), url: c.url, body: c.data, headers: c.headers || {}, timeout: c.timeout });
let tokenSeq = 0;
const tokenReply = (over = {}) => () => ({ access_token: `tok-${++tokenSeq}`, token_type: "O-Bearer", issued_at: Math.floor(Date.now() / 1000), expires_at: Math.floor(Date.now() / 1000) + 7 * 86400, ...over });
const reset = () => { calls = []; routes = []; svc._resetPhonePeTokenCache(); when("/v1/oauth/token", tokenReply()); };
const callsTo = (frag) => calls.filter((c) => c.url.includes(frag));
// capture console output so secrets can be searched for
const capture = async (fn) => {
  const keep = [console.log, console.error, console.warn]; logs = [];
  console.log = console.error = console.warn = (...a) => logs.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" "));
  try { return await fn(); } finally { [console.log, console.error, console.warn] = keep; }
};
const timeoutErr = () => Object.assign(new Error("timeout"), { code: "ECONNABORTED" });

// ── world ───────────────────────────────────────────────────────────────────
const world = (over = {}) => {
  const Order = new FakeModel("Order");
  const PaymentAttempt = new FakeModel("PaymentAttempt", { unique: [["merchantTransactionId"]], defaults: () => ({ checkCount: 0, role: "", paidAmount: 0 }) });
  const PaymentRefund = new FakeModel("PaymentRefund", { unique: [["merchantRefundId"], ["activeKey"]], defaults: () => ({ checkCount: 0, activeKey: null }) });
  const models = { Order, PaymentAttempt, PaymentRefund };
  const raw = Order._insert({
    orderId: "ORD-9", status: "AWAITING_PAYMENT", orderType: "TAKEAWAY", total: 250, paymentStatus: "PENDING_VERIFICATION",
    paymentMethod: "Online", paymentDeadline: new Date(Date.now() + 600_000), payment: { provider: "NONE", state: "CREATED" },
    paymentRecon: { reason: "", status: "", attemptIds: [] }, statusHistory: [], ...over,
  });
  const doc = () => Order.docs.find((d) => d._id === raw._id);
  const live = () => { const o = structuredClone(doc()); o.save = async () => { doc().payment = structuredClone(o.payment); }; return o; };
  const initiate = async () => {
    when("/checkout/v2/pay", { orderId: "OMO1", state: "PENDING", expireAt: Date.now() + 900_000, redirectUrl: "https://mercury-uat.phonepe.com/transact/uat_v2?token=abc" });
    return svc.initiatePhonePePayment({ order: live(), redirectUrl: "https://app.example/order/1?payment=phonepe", callbackUrl: "https://ignored", models });
  };
  return { models, id: raw._id, doc, live, initiate, Order, PaymentAttempt, PaymentRefund, row: (id) => PaymentAttempt.docs.find((a) => a.merchantTransactionId === id) };
};
const statusBody = (state, extra = {}) => ({ orderId: "OMO1", state, amount: 25000, expireAt: Date.now() + 600_000,
  paymentDetails: state === "PENDING" ? [] : [{ paymentMode: "UPI_QR", transactionId: "OMT1", timestamp: Date.now(), amount: 25000, state }], ...extra });
const run = async (handler, { models, body, headers = {}, params = {}, query = {} }) => {
  const req = { models, tenantKey: "t", body, params, query, user: null, get: (h) => headers[h] ?? headers[h?.toLowerCase()] ?? "", headers };
  const out = { status: 200, json: null };
  const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
  await handler(req, res);
  return out;
};
const orderEvt = (mtid, event = "checkout.order.completed", extra = {}) => ({ event, payload: { orderId: "OMO1", merchantId: "M1", merchantOrderId: mtid, state: event.endsWith("failed") ? "FAILED" : "COMPLETED", amount: 25000, expireAt: Date.now() + 1e6, paymentDetails: [{ paymentMode: "UPI_QR", transactionId: "OMT1", timestamp: Date.now(), amount: 25000, state: "COMPLETED" }], metaInfo: { udf1: "x" }, ...extra } });
const hook = (w, body, auth = HOOK_AUTH) => run(ctl.phonePeWebhook, { models: w.models, body, headers: auth === null ? {} : { Authorization: auth } });

console.log("── official endpoints ────────────────────────");
await test("SANDBOX: token, create-payment, status and refund hosts/paths match PhonePe's docs", async () => {
  reset(); process.env.PHONEPE_ENV = "SANDBOX";
  const w = world(); const id = (await w.initiate()).merchantTransactionId;
  when("/order/", statusBody("PENDING")); when("/payments/v2/refund", { refundId: "OMR1", amount: 25000, state: "PENDING" });
  await svc.fetchPhonePeStatus({ order: w.doc() });
  await svc.initiatePhonePeRefund({ merchantTransactionId: id, merchantRefundId: "R1", amount: 25000 });
  await svc.fetchPhonePeRefundStatus("R1").catch(() => {});
  const urls = calls.map((c) => `${c.method} ${c.url.split("?")[0].replace(id, "<id>")}`);
  assert.ok(urls.includes("POST https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token"), urls.join("\n"));
  assert.ok(urls.includes("POST https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay"));
  assert.ok(urls.includes("GET https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/order/<id>/status"));
  assert.ok(urls.includes("POST https://api-preprod.phonepe.com/apis/pg-sandbox/payments/v2/refund"));
  assert.ok(urls.includes("GET https://api-preprod.phonepe.com/apis/pg-sandbox/payments/v2/refund/R1/status"));
});
await test("PRODUCTION: token host path is identity-manager; pay/status/refund are under /apis/pg", async () => {
  reset(); process.env.PHONEPE_ENV = "PRODUCTION";
  const w = world(); const id = (await w.initiate()).merchantTransactionId;
  when("/order/", statusBody("PENDING")); when("/payments/v2/refund", { refundId: "OMR1", amount: 25000, state: "PENDING" });
  await svc.fetchPhonePeStatus({ order: w.doc() });
  await svc.initiatePhonePeRefund({ merchantTransactionId: id, merchantRefundId: "R1", amount: 25000 });
  const urls = calls.map((c) => `${c.method} ${c.url.split("?")[0].replace(id, "<id>")}`);
  assert.ok(urls.includes("POST https://api.phonepe.com/apis/identity-manager/v1/oauth/token"), urls.join("\n"));
  assert.ok(urls.includes("POST https://api.phonepe.com/apis/pg/checkout/v2/pay"));
  assert.ok(urls.includes("GET https://api.phonepe.com/apis/pg/checkout/v2/order/<id>/status"));
  assert.ok(urls.includes("POST https://api.phonepe.com/apis/pg/payments/v2/refund"));
  process.env.PHONEPE_ENV = "SANDBOX";
});
await test("unknown PHONEPE_ENV disables the gateway (never guessed)", () => {
  process.env.PHONEPE_ENV = "stagingg"; assert.equal(svc.isPhonePeConfigured(), false); process.env.PHONEPE_ENV = "SANDBOX";
});

console.log("── authentication / token ────────────────────");
await test("token request: form-encoded client_id, client_version, client_secret, grant_type=client_credentials", async () => {
  reset(); await world().initiate();
  const t = callsTo("/v1/oauth/token")[0];
  assert.equal(t.headers["Content-Type"], "application/x-www-form-urlencoded");
  const f = new URLSearchParams(t.body);
  assert.equal(f.get("client_id"), CLIENT_ID); assert.equal(f.get("client_version"), CLIENT_VERSION);
  assert.equal(f.get("client_secret"), CLIENT_SECRET); assert.equal(f.get("grant_type"), "client_credentials");
});
await test("API calls carry `Authorization: O-Bearer <access_token>`", async () => {
  reset(); await world().initiate();
  assert.match(callsTo("/checkout/v2/pay")[0].headers.Authorization, /^O-Bearer tok-\d+$/);
});
await test("token is cached across calls (not fetched per request)", async () => {
  reset(); const w = world(); await w.initiate(); await w.initiate(); await w.initiate();
  assert.equal(callsTo("/v1/oauth/token").length, 1);
});
await test("token is refreshed before expiry (inside the 5-minute margin) but not before", async () => {
  reset(); when("/v1/oauth/token", tokenReply({ expires_at: Math.floor(Date.now() / 1000) + 3600 }));
  const w = world(); await w.initiate(); await w.initiate();
  assert.equal(callsTo("/v1/oauth/token").length, 1, "1h left → reuse");
  reset(); when("/v1/oauth/token", tokenReply({ expires_at: Math.floor(Date.now() / 1000) + 240 }));
  const w2 = world(); await w2.initiate(); await w2.initiate();
  assert.equal(callsTo("/v1/oauth/token").length, 2, "4 min left → refresh");
});
await test("expires_at in milliseconds is understood too", async () => {
  reset(); when("/v1/oauth/token", tokenReply({ expires_at: Date.now() + 3600_000 }));
  const w = world(); await w.initiate(); await w.initiate();
  assert.equal(callsTo("/v1/oauth/token").length, 1);
});
await test("concurrent first calls share ONE token request (single flight)", async () => {
  reset(); const w = world(); when("/order/", statusBody("PENDING")); await w.initiate(); svc._resetPhonePeTokenCache(); calls = [];
  await Promise.all([1, 2, 3, 4].map(() => svc.fetchPhonePeStatus({ order: w.doc() })));
  assert.equal(callsTo("/v1/oauth/token").length, 1);
});
await test("a 401 drops the cached token and retries once with a new one", async () => {
  reset(); const w = world(); await w.initiate(); when("/order/", statusBody("PENDING")); calls = [];
  let first = true;
  when("/order/", (rec) => { if (first) { first = false; throw Object.assign(new Error("unauthorized"), { response: { status: 401, data: {} } }); } return statusBody("PENDING"); });
  await svc.fetchPhonePeStatus({ order: w.doc() });
  assert.equal(callsTo("/v1/oauth/token").length, 1); assert.equal(callsTo("/order/").length, 2);
});
await test("token endpoint failure surfaces as a clean 502 and the secret is never logged or in the message", async () => {
  reset(); when("/v1/oauth/token", Object.assign(new Error("boom"), { response: { status: 400, data: { code: "BAD" } } }));
  const w = world();
  let err; await capture(async () => { try { await w.initiate(); } catch (e) { err = e; } });
  assert.equal(err.statusCode, 502);
  for (const secret of [CLIENT_SECRET, HOOK_PASS]) {
    assert.equal(logs.join("\n").includes(secret), false, "logs");
    assert.equal(String(err.message).includes(secret), false, "message");
  }
});

console.log("── create payment ────────────────────────────");
await test("request body follows the docs: merchantOrderId, paise amount, expireAfter 300–3600, PG_CHECKOUT, redirectUrl; no currency, no callbackUrl", async () => {
  reset(); const w = world(); const r = await w.initiate();
  const b = callsTo("/checkout/v2/pay")[0].body;
  assert.equal(b.merchantOrderId, r.merchantTransactionId); assert.match(b.merchantOrderId, /^[A-Za-z0-9_-]{1,63}$/);
  assert.equal(b.amount, 25000); assert.ok(b.expireAfter >= 300 && b.expireAfter <= 3600);
  assert.equal(b.paymentFlow.type, "PG_CHECKOUT"); assert.equal(b.paymentFlow.merchantUrls.redirectUrl, "https://app.example/order/1?payment=phonepe");
  assert.equal("currency" in b, false); assert.equal(JSON.stringify(b).includes("ignored"), false);
});
await test("the amount comes from the server's order total, never from the caller", async () => {
  reset(); const w = world({ total: 123.45 }); await w.initiate();
  assert.equal(callsTo("/checkout/v2/pay")[0].body.amount, 12345);
});
await test("PhonePe's redirectUrl is returned exactly as received", async () => {
  reset(); const r = await world().initiate();
  assert.equal(r.redirectUrl, "https://mercury-uat.phonepe.com/transact/uat_v2?token=abc");
});
await test("order below PhonePe's ₹1 (100 paise) minimum is refused before any PhonePe call", async () => {
  reset(); const w = world({ total: 0.5 });
  await assert.rejects(w.initiate(), (e) => e.statusCode === 400);
  assert.equal(callsTo("/checkout/v2/pay").length, 0); assert.equal(w.PaymentAttempt.docs.length, 0);
});
await test("attempt stored (PENDING) before the call; PhonePe BAD_REQUEST marks it FAILED", async () => {
  reset(); const w = world();
  when("/checkout/v2/pay", Object.assign(new Error("x"), { response: { status: 400, data: { code: "BAD_REQUEST", message: "Please check the inputs you have provided." } } }));
  await capture(async () => assert.rejects(svc.initiatePhonePePayment({ order: w.live(), redirectUrl: "r", callbackUrl: "c", models: w.models }), (e) => e.statusCode === 502));
  assert.equal(w.PaymentAttempt.docs[0].state, "FAILED");
});

console.log("── order status: response validation ─────────");
const withAttempt = async () => { reset(); const w = world(); const id = (await w.initiate()).merchantTransactionId; return { w, id }; };
await test("COMPLETED / FAILED / PENDING map to SUCCESS / FAILED / PENDING; unknown → PENDING (never SUCCESS)", async () => {
  const { w } = await withAttempt();
  for (const [s, exp] of [["COMPLETED", "SUCCESS"], ["FAILED", "FAILED"], ["PENDING", "PENDING"], ["WEIRD", "PENDING"], ["", "PENDING"]]) {
    routes = routes.filter((r) => r.frag !== "/order/"); when("/order/", statusBody(s));
    assert.equal((await svc.fetchPhonePeStatus({ order: w.doc() })).state, exp, s);
  }
});
await test("amount is read from the root and compared to the attempt (wrong amount → mismatch, never PAID)", async () => {
  const { w, id } = await withAttempt(); when("/order/", statusBody("COMPLETED", { amount: 100, paymentDetails: [{ state: "COMPLETED", transactionId: "T" }] }));
  const res = await svc.fetchPhonePeStatus({ order: w.doc() });
  const r = await capture(() => svc.applyPhonePeResult({ models: w.models, orderId: w.id, merchantTransactionId: id, result: res }));
  assert.equal(r.mismatch, true); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.doc().status, "AWAITING_PAYMENT");
});
await test("a non-INR currency in the response is a mismatch", async () => {
  const { w, id } = await withAttempt(); when("/order/", statusBody("COMPLETED", { currency: "USD" }));
  const res = await svc.fetchPhonePeStatus({ order: w.doc() }); assert.equal(res.currency, "USD");
  const r = await capture(() => svc.applyPhonePeResult({ models: w.models, orderId: w.id, merchantTransactionId: id, result: res }));
  assert.equal(r.mismatch, true); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
});
await test("a response for a DIFFERENT merchantOrderId is rejected (502), nothing applied", async () => {
  const { w } = await withAttempt(); when("/order/", statusBody("COMPLETED", { merchantOrderId: "SOMEONE_ELSES" }));
  await capture(async () => assert.rejects(svc.fetchPhonePeStatus({ order: w.doc() }), (e) => e.statusCode === 502));
});
await test("fail closed: root COMPLETED but the reported attempts are all FAILED → treated as PENDING", async () => {
  const { w } = await withAttempt(); when("/order/", statusBody("COMPLETED", { paymentDetails: [{ state: "FAILED", transactionId: "T" }] }));
  assert.equal((await svc.fetchPhonePeStatus({ order: w.doc() })).state, "PENDING");
});
await test("transaction id is taken from the COMPLETED attempt", async () => {
  const { w } = await withAttempt(); when("/order/", statusBody("COMPLETED", { paymentDetails: [{ state: "FAILED", transactionId: "OLD" }, { state: "COMPLETED", transactionId: "GOOD" }] }));
  assert.equal((await svc.fetchPhonePeStatus({ order: w.doc() })).phonepeTransactionId, "GOOD");
});
await test("PhonePe INVALID_MERCHANT_ORDER_ID / network error → 502, no state change", async () => {
  const { w } = await withAttempt(); when("/order/", Object.assign(new Error("x"), { response: { status: 404, data: { code: "INVALID_MERCHANT_ORDER_ID" } } }));
  await capture(async () => assert.rejects(svc.fetchPhonePeStatus({ order: w.doc() }), (e) => e.statusCode === 502));
});

console.log("── webhook authentication ────────────────────");
await test("Authorization = SHA256('username:password') lower-case hex is accepted", () => {
  assert.equal(svc.verifyWebhookAuth(HOOK_AUTH), true);
  assert.equal(svc.verifyWebhookAuth(sha("ef4c914c591698b268db3c64163eafda7209a630f236ebf0eebf045460df723a")), false);
});
await test("wrong password, wrong username, password alone, user:pass in clear, empty, missing → all rejected", () => {
  for (const bad of [sha(`${HOOK_USER}:wrong`), sha(`other:${HOOK_PASS}`), sha(HOOK_PASS), `${HOOK_USER}:${HOOK_PASS}`, "", undefined, null, "x".repeat(500)])
    assert.equal(svc.verifyWebhookAuth(bad), false, String(bad).slice(0, 20));
});
await test("no webhook credentials configured → nothing authenticates", () => {
  const u = process.env.PHONEPE_WEBHOOK_USERNAME; delete process.env.PHONEPE_WEBHOOK_USERNAME;
  assert.equal(svc.verifyWebhookAuth(HOOK_AUTH), false); process.env.PHONEPE_WEBHOOK_USERNAME = u;
});
await test("unauthenticated webhook → 401, no PhonePe call, order untouched", async () => {
  const { w, id } = await withAttempt(); calls = [];
  for (const a of [sha("x:y"), null]) assert.equal((await capture(() => hook(w, orderEvt(id), a))).status, 401);
  assert.equal(calls.length, 0); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
});

console.log("── webhook events + payloads ─────────────────");
await test("documented events are recognised: 4 REST events (+ refund.accepted, + legacy pg.order.*)", () => {
  for (const e of ["checkout.order.completed", "checkout.order.failed"]) assert.equal(svc.parseWebhookEvent(orderEvt("T1", e)).kind, "ORDER");
  for (const e of ["pg.refund.completed", "pg.refund.failed", "pg.refund.accepted"]) assert.equal(svc.parseWebhookEvent({ event: e, payload: { merchantRefundId: "R1", originalMerchantOrderId: "T1" } }).kind, "REFUND");
  assert.equal(svc.parseWebhookEvent({ event: "pg.settlement.done", payload: {} }).kind, "IGNORED");
});
await test("documented order payload (extra fields, paymentDetails, metaInfo) parses — no strict deserialisation", () => {
  const p = svc.parseWebhookEvent(orderEvt("T1", "checkout.order.completed", { somethingNew: { a: 1 }, paymentDetails: [{ weird: true }] }));
  assert.equal(p.kind, "ORDER"); assert.equal(p.merchantOrderId, "T1");
});
await test("the deprecated `type` field is ignored — only `event` decides", () => {
  assert.equal(svc.parseWebhookEvent({ type: "PG_ORDER_COMPLETED", payload: { merchantOrderId: "T1" } }).kind, "INVALID");
  assert.equal(svc.parseWebhookEvent({ type: "PG_ORDER_FAILED", event: "checkout.order.completed", payload: { merchantOrderId: "T1" } }).kind, "ORDER");
});
await test("the outcome comes from the status API, not the payload: payload says COMPLETED, PhonePe says FAILED → not paid", async () => {
  const { w, id } = await withAttempt(); when("/order/", statusBody("FAILED"));
  await capture(() => hook(w, orderEvt(id)));
  assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.doc().payment.state, "FAILED");
});
await test("payload `amount` is not trusted: a forged amount in the body changes nothing; PhonePe's amount is used", async () => {
  const { w, id } = await withAttempt(); when("/order/", statusBody("COMPLETED"));
  await capture(() => hook(w, orderEvt(id, "checkout.order.completed", { amount: 1 })));
  assert.equal(w.doc().paymentStatus, "PAID");
});
await test("webhook for another merchant (when PHONEPE_MERCHANT_ID is set) is ignored", async () => {
  const { w, id } = await withAttempt(); process.env.PHONEPE_MERCHANT_ID = "MINE"; when("/order/", statusBody("COMPLETED")); calls = [];
  const r = await capture(() => hook(w, orderEvt(id, "checkout.order.completed", { merchantId: "THEIRS" })));
  delete process.env.PHONEPE_MERCHANT_ID;
  assert.equal(r.status, 200); assert.equal(callsTo("/order/").length, 0); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
});
await test("DUPLICATE delivery: second webhook is a no-op without calling PhonePe again", async () => {
  const { w, id } = await withAttempt(); when("/order/", statusBody("COMPLETED"));
  await capture(() => hook(w, orderEvt(id))); const paidAt = w.doc().paidAt; calls = [];
  assert.equal((await capture(() => hook(w, orderEvt(id)))).status, 200);
  assert.equal(callsTo("/order/").length, 0); assert.equal(w.doc().paidAt, paidAt);
});
await test("PhonePe's 3–5 s limit: the verification call is bounded to 3 s; a slow PhonePe → 503 (redelivery), order untouched", async () => {
  const { w, id } = await withAttempt(); calls = []; when("/order/", timeoutErr());
  const r = await capture(() => hook(w, orderEvt(id)));
  assert.equal(r.status, 503); assert.equal(callsTo("/order/")[0].timeout, 3000); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
});
await test("out of order: a late FAILED webhook cannot un-pay a COMPLETED payment", async () => {
  const { w, id } = await withAttempt(); when("/order/", statusBody("COMPLETED")); await capture(() => hook(w, orderEvt(id)));
  routes = routes.filter((r) => r.frag !== "/order/"); when("/order/", statusBody("FAILED")); await capture(() => hook(w, orderEvt(id, "checkout.order.failed")));
  assert.equal(w.doc().paymentStatus, "PAID");
});

console.log("── nothing unpaid reaches the kitchen ────────");
const kitchenSafe = (o) => assert.ok(!["CONFIRMED", "PREPARING", "READY", "DELIVERED", "COMPLETED"].includes(o.status), `status ${o.status} must not be reachable`);
await test("FAILED / PENDING / wrong amount / unauthenticated / forged-COMPLETED: order stays AWAITING_PAYMENT, never promoted", async () => {
  for (const [label, statusResp, auth] of [["failed", statusBody("FAILED"), HOOK_AUTH], ["pending", statusBody("PENDING"), HOOK_AUTH],
    ["wrong amount", statusBody("COMPLETED", { amount: 100 }), HOOK_AUTH], ["bad auth", statusBody("COMPLETED"), sha("x:y")],
    ["forged completed", statusBody("PENDING"), HOOK_AUTH]]) {
    const { w, id } = await withAttempt(); when("/order/", statusResp);
    await capture(() => hook(w, orderEvt(id, "checkout.order.completed"), auth));
    assert.equal(w.doc().status, "AWAITING_PAYMENT", label); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION", label);
  }
});
await test("a VERIFIED payment moves it to 'awaiting confirmation' only — staff must still accept; it never jumps to the kitchen", async () => {
  const { w, id } = await withAttempt(); when("/order/", statusBody("COMPLETED"));
  await capture(() => hook(w, orderEvt(id)));
  assert.equal(w.doc().paymentStatus, "PAID"); assert.equal(w.doc().status, "PENDING_CONFIRMATION"); kitchenSafe(w.doc());
});
await test("the V2 reconciliation tick also promotes only on a verified COMPLETED", async () => {
  const { w, id } = await withAttempt(); w.row(id).nextCheckAt = new Date(0); when("/order/", statusBody("PENDING"));
  await capture(() => recon.runPaymentReconTick({ models: w.models, now: new Date() }));
  assert.equal(w.doc().status, "AWAITING_PAYMENT");
  w.row(id).nextCheckAt = new Date(0); routes = routes.filter((r) => r.frag !== "/order/"); when("/order/", statusBody("COMPLETED"));
  await capture(() => recon.runPaymentReconTick({ models: w.models, now: new Date() }));
  assert.equal(w.doc().status, "PENDING_CONFIRMATION"); kitchenSafe(w.doc());
});

console.log("── safeguards preserved under V2 ─────────────");
await test("late payment (order cancelled): recorded LATE_PAYMENT, stays CANCELLED, history untouched", async () => {
  const { w, id } = await withAttempt(); w.doc().status = "CANCELLED"; w.doc().statusHistory = [{ status: "CANCELLED" }]; when("/order/", statusBody("COMPLETED"));
  await capture(() => hook(w, orderEvt(id)));
  assert.equal(w.doc().status, "CANCELLED"); assert.equal(w.doc().paymentStatus, "PAID"); assert.equal(w.doc().paymentRecon.reason, "LATE_PAYMENT"); assert.equal(w.doc().statusHistory.length, 1);
});
await test("duplicate payment (two attempts both COMPLETED): second flagged DUPLICATE_PAYMENT, bill untouched", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId; const a2 = (await w.initiate()).merchantTransactionId;
  when("/order/", statusBody("COMPLETED"));
  await capture(() => hook(w, orderEvt(a1))); const paidAt = w.doc().paidAt; await capture(() => hook(w, orderEvt(a2)));
  assert.equal(w.doc().payment.paidAttemptId, a1); assert.equal(w.doc().paidAt, paidAt); assert.equal(w.doc().paymentRecon.reason, "DUPLICATE_PAYMENT"); assert.equal(w.row(a2).role, "DUPLICATE");
});
await test("older attempt completes after a retry: matched by attempt id and paid once", async () => {
  reset(); const w = world(); const a1 = (await w.initiate()).merchantTransactionId; await w.initiate(); when("/order/", statusBody("COMPLETED"));
  await capture(() => hook(w, orderEvt(a1)));
  assert.equal(w.doc().paymentStatus, "PAID"); assert.equal(w.doc().payment.paidAttemptId, a1);
});
await test("amount mismatch → AMOUNT_MISMATCH flag, never paid", async () => {
  const { w, id } = await withAttempt(); when("/order/", statusBody("COMPLETED", { amount: 24999 }));
  await capture(() => hook(w, orderEvt(id)));
  assert.equal(w.doc().payment.state, "AMOUNT_MISMATCH"); assert.equal(w.doc().paymentRecon.reason, "AMOUNT_MISMATCH"); assert.equal(w.doc().paymentStatus, "PENDING_VERIFICATION");
});

console.log("── refunds ───────────────────────────────────");
const paidCancelled = async () => { reset(); const w = world({ status: "CANCELLED" }); const id = (await w.initiate()).merchantTransactionId; when("/order/", statusBody("COMPLETED")); await capture(() => svc.applyPhonePeResult({ models: w.models, orderId: w.id, merchantTransactionId: id, result: { state: "SUCCESS", amount: 25000, code: "COMPLETED" } })); return { w, id }; };
const admin = { _id: "a", role: "admin", name: "Asha" };
await test("refund create: body {merchantRefundId ≤63, originalMerchantOrderId, amount paise}; PENDING stored", async () => {
  const { w, id } = await paidCancelled(); when("/payments/v2/refund", (rec) => (rec.method === "POST" ? { refundId: "OMR1", amount: 25000, state: "PENDING" } : {}));
  const rf = await recon.requestRefund({ models: w.models, orderId: w.id, attemptId: id, reason: "late payment, cancelled", actor: admin });
  const b = callsTo("/payments/v2/refund").find((c) => c.method === "POST").body;
  assert.deepEqual(Object.keys(b).sort(), ["amount", "merchantRefundId", "originalMerchantOrderId"]);
  assert.equal(b.originalMerchantOrderId, id); assert.equal(b.amount, 25000); assert.ok(b.merchantRefundId.length <= 63); assert.equal(rf.state, "PENDING");
});
await test("duplicate refund request is refused — PhonePe called once", async () => {
  const { w, id } = await paidCancelled(); when("/payments/v2/refund", { refundId: "OMR1", amount: 25000, state: "PENDING" });
  await recon.requestRefund({ models: w.models, orderId: w.id, attemptId: id, reason: "late payment, cancelled", actor: admin });
  await assert.rejects(recon.requestRefund({ models: w.models, orderId: w.id, attemptId: id, reason: "second click here", actor: admin }), (e) => e.statusCode === 409);
  assert.equal(callsTo("/payments/v2/refund").filter((c) => c.method === "POST").length, 1);
});
await test("refund status: PENDING / CONFIRMED stay in progress; COMPLETED and FAILED are final", async () => {
  const { w, id } = await paidCancelled(); when("/payments/v2/refund", (rec) => (rec.method === "POST" ? { refundId: "OMR1", amount: 25000, state: "PENDING" } : { state: "CONFIRMED", amount: 25000, originalMerchantOrderId: id }));
  const rf = await recon.requestRefund({ models: w.models, orderId: w.id, attemptId: id, reason: "late payment, cancelled", actor: admin });
  assert.equal((await recon.refreshRefund({ models: w.models, merchantRefundId: rf.merchantRefundId })).refund.state, "PENDING");
  routes = routes.filter((r) => r.frag !== "/payments/v2/refund"); when("/payments/v2/refund", { state: "COMPLETED", amount: 25000, originalMerchantOrderId: id, refundId: "OMR1" });
  assert.equal((await recon.refreshRefund({ models: w.models, merchantRefundId: rf.merchantRefundId })).refund.state, "COMPLETED");
  assert.equal(w.doc().paymentRecon.status, "REFUNDED");
});
await test("refund status for a DIFFERENT original order is rejected (identity check)", async () => {
  const { w, id } = await paidCancelled(); when("/payments/v2/refund", (rec) => (rec.method === "POST" ? { refundId: "OMR1", amount: 25000, state: "PENDING" } : { state: "COMPLETED", amount: 25000, originalMerchantOrderId: "OTHER_ORDER" }));
  const rf = await recon.requestRefund({ models: w.models, orderId: w.id, attemptId: id, reason: "late payment, cancelled", actor: admin });
  await capture(async () => assert.rejects(recon.refreshRefund({ models: w.models, merchantRefundId: rf.merchantRefundId })));
  assert.equal(w.PaymentRefund.docs[0].state, "PENDING");
});
await test("an Admin refund PhonePe reports COMPLETED for a different amount is NOT recorded as done", async () => {
  const { w, id } = await paidCancelled(); when("/payments/v2/refund", (rec) => (rec.method === "POST" ? { refundId: "OMR1", amount: 25000, state: "PENDING" } : { state: "COMPLETED", amount: 10000, originalMerchantOrderId: id }));
  const rf = await recon.requestRefund({ models: w.models, orderId: w.id, attemptId: id, reason: "late payment, cancelled", actor: admin });
  const out = await capture(() => recon.refreshRefund({ models: w.models, merchantRefundId: rf.merchantRefundId }));
  assert.equal(out.amountMismatch, true); assert.equal(w.PaymentRefund.docs[0].state, "PENDING");
});
await test("refund below PhonePe's ₹1 minimum is not eligible", () => {
  const e = recon.refundEligibility({ order: { status: "CANCELLED", payment: {} }, attempt: { state: "SUCCESS", amount: 50, merchantTransactionId: "T" } });
  assert.equal(e.ok, false); assert.match(e.reason, /₹1/);
});
await test("refund webhook with merchantRefundId (CARD sample) → status re-read, recorded", async () => {
  const { w, id } = await paidCancelled(); when("/payments/v2/refund", (rec) => (rec.method === "POST" ? { refundId: "OMR1", amount: 25000, state: "PENDING" } : { state: "COMPLETED", amount: 25000, originalMerchantOrderId: id }));
  const rf = await recon.requestRefund({ models: w.models, orderId: w.id, attemptId: id, reason: "late payment, cancelled", actor: admin });
  await capture(() => hook(w, { event: "pg.refund.completed", payload: { merchantId: "M", merchantRefundId: rf.merchantRefundId, originalMerchantOrderId: id, amount: 25000, state: "COMPLETED", refundId: "OMR1", timestamp: Date.now() } }));
  assert.equal(w.PaymentRefund.docs[0].state, "COMPLETED");
});
await test("refund webhook WITHOUT merchantRefundId (UPI sample: only originalMerchantOrderId + refundId) → open refunds of that order re-checked", async () => {
  const { w, id } = await paidCancelled(); when("/payments/v2/refund", (rec) => (rec.method === "POST" ? { refundId: "OMR1", amount: 25000, state: "PENDING" } : { state: "COMPLETED", amount: 25000, originalMerchantOrderId: id }));
  await recon.requestRefund({ models: w.models, orderId: w.id, attemptId: id, reason: "late payment, cancelled", actor: admin });
  const r = await capture(() => hook(w, { event: "pg.refund.completed", payload: { originalMerchantOrderId: id, refundId: "OMR1", amount: 25000, state: "COMPLETED", splitInstruments: [] } }));
  assert.equal(r.status, 200); assert.equal(w.PaymentRefund.docs[0].state, "COMPLETED");
});
await test("refund webhook naming nothing usable → 400; unknown order → 200", async () => {
  const { w } = await paidCancelled();
  assert.equal((await capture(() => hook(w, { event: "pg.refund.failed", payload: { refundId: "OMR1" } }))).status, 400);
  assert.equal((await capture(() => hook(w, { event: "pg.refund.failed", payload: { originalMerchantOrderId: "Tnope" } }))).status, 200);
});
await test("a forged refund-completed webhook cannot complete a refund PhonePe says is FAILED", async () => {
  const { w, id } = await paidCancelled(); when("/payments/v2/refund", (rec) => (rec.method === "POST" ? { refundId: "OMR1", amount: 25000, state: "PENDING" } : { state: "FAILED", amount: 25000, originalMerchantOrderId: id }));
  const rf = await recon.requestRefund({ models: w.models, orderId: w.id, attemptId: id, reason: "late payment, cancelled", actor: admin });
  await capture(() => hook(w, { event: "pg.refund.completed", payload: { merchantRefundId: rf.merchantRefundId, originalMerchantOrderId: id } }));
  assert.equal(w.PaymentRefund.docs[0].state, "FAILED");
});

console.log("── status polling schedule (UAT checklist) ───");
await test("V2 schedule: first check ~22 s, then 3 s / 6 s / 10 s / 30 s / 60 s by attempt age", async () => {
  assert.equal(svc.V2_FIRST_CHECK_MS, 22_000);
  assert.deepEqual([30_000, 60_000, 100_000, 150_000, 200_000, 400_000, 900_000].map(svc.v2PollDelayMs), [3000, 6000, 6000, 10000, 30000, 60000, 60000]);
  reset(); const w = world(); const id = (await w.initiate()).merchantTransactionId;
  assert.ok(Math.abs(w.row(id).nextCheckAt - w.row(id).lastCheckedAt - 22_000) < 50, "first check is scheduled 22 s out");
});
await test("V2 polls until the order's lifetime + 5 min, then EXPIRED; V1 keeps its exponential back-off and 12-check cap", async () => {
  reset(); const w = world(); const id = (await w.initiate()).merchantTransactionId; when("/order/", statusBody("PENDING"));
  const t0 = w.row(id).createdAt.getTime();
  w.row(id).nextCheckAt = new Date(0);
  await capture(() => recon.runPaymentReconTick({ models: w.models, now: new Date(t0 + 60_000) }));
  assert.equal(w.row(id).state, "PENDING"); assert.equal(w.row(id).nextCheckAt.getTime(), t0 + 60_000 + 6000);
  w.row(id).nextCheckAt = new Date(0);
  await capture(() => recon.runPaymentReconTick({ models: w.models, now: new Date(t0 + svc.V2_POLL_WINDOW_MS + 1000) }));
  assert.equal(w.row(id).state, "EXPIRED");
  process.env.PHONEPE_API_VERSION = "V1"; assert.equal(svc.nextReconDelayMs({ checkCount: 2, ageMs: 999999 }), svc.reconDelayMs(2)); assert.equal(svc.maxReconChecks(), svc.RECON_MAX_CHECKS);
  process.env.PHONEPE_API_VERSION = "V2";
});

console.log("── V1 stays a separate, working configuration ");
await test("with PHONEPE_API_VERSION=V1 (or unset) the V1 salt-key path is used and V2 vars are ignored", async () => {
  Object.assign(process.env, { PHONEPE_API_VERSION: "V1", PHONEPE_MERCHANT_ID: "M1", PHONEPE_SALT_KEY: "salt", PHONEPE_SALT_INDEX: "1" });
  reset(); when("/pg/v1/pay", { success: true, code: "SUCCESS", data: { instrumentResponse: { redirectInfo: { url: "https://v1.example/pay" } } } });
  const w = world(); const r = await svc.initiatePhonePePayment({ order: w.live(), redirectUrl: "r", callbackUrl: "https://api/cb", models: w.models });
  assert.equal(r.redirectUrl, "https://v1.example/pay"); assert.equal(callsTo("/v1/oauth/token").length, 0); assert.ok(callsTo("/pg/v1/pay")[0].headers["X-VERIFY"].endsWith("###1"));
  assert.equal((await run(ctl.phonePeWebhook, { models: w.models, body: orderEvt("T"), headers: { Authorization: HOOK_AUTH } })).status, 503, "V2 webhook is off under V1");
  delete process.env.PHONEPE_API_VERSION; assert.equal(svc.phonePeApiVersion(), "V1");
  Object.assign(process.env, { PHONEPE_API_VERSION: "V2" }); delete process.env.PHONEPE_MERCHANT_ID; delete process.env.PHONEPE_SALT_KEY;
});

console.log("── secrets never leak ────────────────────────");
await test("no client secret, token, webhook password or auth hash appears in logs across failures", async () => {
  reset(); const w = world(); const id = (await w.initiate()).merchantTransactionId;
  await capture(async () => {
    when("/order/", timeoutErr()); await hook(w, orderEvt(id));                    // PhonePe down
    await hook(w, orderEvt(id), sha("bad:creds"));                                  // bad auth
    await hook(w, { event: "checkout.order.completed" });                           // malformed
    routes = routes.filter((r) => r.frag !== "/v1/oauth/token"); when("/v1/oauth/token", Object.assign(new Error("denied"), { response: { status: 401, data: {} } }));
    svc._resetPhonePeTokenCache(); await hook(w, orderEvt(id));                     // token failure
  });
  const out = logs.join("\n");
  for (const s of [CLIENT_SECRET, HOOK_PASS, HOOK_AUTH, "tok-"]) assert.equal(out.includes(s), false, `leaked: ${s.slice(0, 6)}…`);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
