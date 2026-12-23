// test/paymentModes.test.js
// ─────────────────────────────────────────────────────────────────────────────
// Admin payment mode (CASH | ONLINE | BOTH) end to end, with PhonePe V2 MOCKED:
//   profile API → checkout options → order creation → payment initiation →
//   verified payment → order promoted (kitchen) — and every way to bypass it.
// axios is stubbed: no request leaves the process, no real payment/refund.
//   node test/paymentModes.test.js
// ─────────────────────────────────────────────────────────────────────────────
import assert from "node:assert/strict";
import axios from "axios";

const CLIENT_SECRET = "test-client-secret-VALUE-1234";
Object.assign(process.env, {
  JWT_SECRET: "t", NODE_ENV: "test", PHONEPE_API_VERSION: "V2", PHONEPE_ENV: "SANDBOX",
  PHONEPE_CLIENT_ID: "TEST-CLIENT-ID", PHONEPE_CLIENT_SECRET: CLIENT_SECRET, PHONEPE_CLIENT_VERSION: "1",
  PHONEPE_WEBHOOK_USERNAME: "hook_user_test", PHONEPE_WEBHOOK_PASSWORD: "hook-pass-VALUE-abcdefghijkl",
  CLIENT_URL: "https://app.example", PUBLIC_API_URL: "https://api.example",
});
delete process.env.PHONEPE_MERCHANT_ID; delete process.env.PHONEPE_SALT_KEY;

const svc = await import("../services/paymentService.js");
const ctl = await import("../controllers/paymentController.js");
const prof = await import("../controllers/profileController.js");
const pm = await import("../utils/paymentMode.js");
const { paymentDisplayState, canRetryOnlinePayment, PENDING_RETRY_AFTER_MS } = await import("../utils/paymentDisplayState.js");
const { placeOrderTx } = await import("../services/orderService.js");
const { FakeModel } = await import("./fakeMongo.js");

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok - ${name}`); }
  catch (err) { failed++; console.error(`  FAIL - ${name}\n         ${err.stack || err.message}`); }
};

// ── PhonePe mock ────────────────────────────────────────────────────────────
let calls = []; let routes = [];
const when = (frag, reply) => routes.unshift({ frag, reply });
const answer = (rec) => {
  calls.push(rec);
  const r = routes.find((x) => rec.url.includes(x.frag));
  if (!r) throw new Error(`unscripted ${rec.method} ${rec.url}`);
  const v = typeof r.reply === "function" ? r.reply(rec) : r.reply;
  if (v instanceof Error) throw v;
  return { data: v };
};
axios.post = async (url, body, cfg) => answer({ method: "POST", url, body, headers: cfg?.headers || {} });
axios.request = async (c) => answer({ method: String(c.method).toUpperCase(), url: c.url, body: c.data, headers: c.headers || {} });
const reset = () => {
  calls = []; routes = []; svc._resetPhonePeTokenCache();
  when("/v1/oauth/token", { access_token: "tok", token_type: "O-Bearer", expires_at: Math.floor(Date.now() / 1000) + 86400 });
};
const payCalls = () => calls.filter((c) => c.url.includes("/checkout/v2/pay"));
const phonePe = (on) => {
  if (on) Object.assign(process.env, { PHONEPE_API_VERSION: "V2", PHONEPE_CLIENT_ID: "TEST-CLIENT-ID", PHONEPE_CLIENT_SECRET: CLIENT_SECRET });
  else { delete process.env.PHONEPE_CLIENT_ID; delete process.env.PHONEPE_CLIENT_SECRET; }
};
const payOk = () => when("/checkout/v2/pay", { orderId: "OMO1", state: "PENDING", redirectUrl: "https://mercury-uat.phonepe.com/transact/uat_v2?token=abc" });
const statusBody = (state) => ({ orderId: "OMO1", state, amount: 9000,
  paymentDetails: state === "PENDING" ? [] : [{ paymentMode: "UPI_QR", transactionId: "OMT1", amount: 9000, state }] });

// ── fake restaurant + order store ───────────────────────────────────────────
const MENU = [{ _id: "m1", name: "Cold Coffee", price: 90, isAvailable: true, category: "Drinks" }];
const world = ({ mode, extraProfile = {} } = {}) => {
  const profile = { restaurantName: "R", gstRate: 0, serviceCharge: 0, paymentMode: mode, ...extraProfile };
  const Order = new FakeModel("Order", { defaults: () => ({ statusHistory: [], payment: { provider: "NONE", state: "CREATED" }, paymentRecon: { reason: "", status: "", attemptIds: [] } }) });
  const PaymentAttempt = new FakeModel("PaymentAttempt", { unique: [["merchantTransactionId"]], defaults: () => ({ checkCount: 0, role: "", paidAmount: 0 }) });
  const PaymentRefund = new FakeModel("PaymentRefund", { unique: [["merchantRefundId"], ["activeKey"]], defaults: () => ({ checkCount: 0, activeKey: null }) });
  // Orders handed out by findById carry a save() like a mongoose document.
  const withSave = (o) => { if (!o) return o; o.save = async () => { const d = Order.docs.find((x) => x._id === o._id); d.payment = structuredClone(o.payment); }; return o; };
  const findById = Order.findById.bind(Order);
  Order.findById = (id) => { const q = findById(id); const t = q.then.bind(q); q.then = (res, rej) => t((o) => res(withSave(o)), rej); return q; };
  const RestaurantProfile = { findOne: () => ({ select: () => ({ lean: async () => profile }), then: (r, j) => Promise.resolve({ ...profile, toObject: () => ({ ...profile }), save: async () => {} }).then(r, j), lean: async () => profile }) };
  const models = { Order, PaymentAttempt, PaymentRefund, RestaurantProfile,
    MenuItem: { findById: async (id) => MENU.find((m) => m._id === id) || null },
    Category: { find: () => ({ select: () => ({ lean: async () => [] }) }) },
    Recipe: { find: async () => [] }, InventoryItem: {}, KOTJob: {},
    Table: { findOne: async () => null, updateOne: async () => ({}) },
    TableSession: { findOne: async () => null } };
  return { models, profile, Order, PaymentAttempt };
};
const customer = { _id: "cust1", role: "customer", name: "Asha", phone: "9999999999" };
const orderBody = (extra = {}) => ({ items: [{ menuItemId: "m1", qty: 1 }], orderType: "TAKEAWAY", customerName: "Asha", customerPhone: "9999999999", ...extra });
const place = async (w, extra) => {
  // placeOrderTx persists through Order.create / findOne; reuse the FakeModel but give it what it needs.
  return placeOrderTx({ req: { models: w.models, db: {}, user: customer }, body: orderBody(extra) });
};
const run = async (handler, { models, body, params = {}, user = customer, headers = {} }) => {
  const req = { models, tenantKey: "t", body, params, query: {}, user, get: (h) => headers[h] ?? "", headers, protocol: "https" };
  const out = { status: 200, json: null, headers: {} };
  const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; }, set(k, v) { out.headers[k] = v; return this; } };
  await handler(req, res);
  return out;
};
// An existing pay-first order straight in the store (what placeOrderTx produces).
const seedOrder = (w, over = {}) => w.Order._insert({
  orderId: "ORD-9", status: "AWAITING_PAYMENT", orderType: "TAKEAWAY", total: 90, user: customer._id,
  paymentStatus: "PENDING_VERIFICATION", paymentMethod: "Online", paymentDeadline: new Date(Date.now() + 600_000), ...over,
});

// ═════════════════════════════════════════════════════════════════════════════
console.log("── profile API: what the customer app is told ──");
for (const [mode, on, methods, reqd] of [
  ["CASH", true, ["Cash"], false], ["ONLINE", true, ["Online"], false], ["BOTH", true, ["Cash", "Online"], false],
  ["CASH", false, ["Cash"], false], ["BOTH", false, ["Cash"], true], ["ONLINE", false, [], true],
  [undefined, true, ["Cash"], false], ["garbage", true, ["Cash"], false],
]) {
  await test(`mode ${mode ?? "(unset)"} · PhonePe ${on ? "on" : "off"} → methods [${methods}]`, async () => {
    phonePe(on); reset();
    const w = world({ mode });
    const out = await run(prof.getRestaurantProfile, { models: w.models, user: null });
    const d = out.json.data;
    assert.deepEqual(d.paymentOptions.methods, methods);
    assert.equal(d.paymentOptions.onlineRequested, reqd);
    assert.equal(d.phonePeEnabled, on);
    assert.equal(out.headers["Cache-Control"], "no-store", "customers must not see a stale mode");
    assert.equal(d.phonePeStatus, undefined, "config diagnostics are admin-only");
    assert.ok(!JSON.stringify(d).includes(CLIENT_SECRET), "secrets never reach the client");
    assert.equal(calls.length, 0, "reading the profile never calls PhonePe");
  });
}
await test("admin sees which variables are missing (names only, never values)", async () => {
  phonePe(false); reset();
  const out = await run(prof.getRestaurantProfile, { models: world({ mode: "BOTH" }).models, user: { _id: "a", role: "admin" } });
  const st = out.json.data.phonePeStatus;
  assert.equal(st.configured, false);
  assert.ok(st.problems.some((p) => /PHONEPE_CLIENT_ID/.test(p)), st.problems.join(" | "));
  assert.ok(!JSON.stringify(st).includes(CLIENT_SECRET));
});
await test("V2 credentials present but PHONEPE_API_VERSION not V2 → explained, still disabled (never guessed)", async () => {
  phonePe(true); process.env.PHONEPE_API_VERSION = "";
  const st = svc.phonePeConfigStatus();
  assert.equal(st.configured, false);
  assert.ok(st.problems.some((p) => /PHONEPE_API_VERSION/.test(p)));
  process.env.PHONEPE_API_VERSION = "V2";
});

console.log("── saving the mode (Admin → Profile) ──");
const save = async (mode) => {
  const w = world({ mode: "CASH" });
  const doc = { ...w.profile, toObject() { return { ...this }; }, async save() {} };
  const models = { RestaurantProfile: { findOne: async () => doc, create: async () => doc } };
  return run(prof.updateRestaurantProfile, { models, body: { paymentMode: mode }, user: { _id: "a", role: "admin" } });
};
await test("ONLINE cannot be saved while PhonePe is not configured (409 + the missing variables)", async () => {
  phonePe(false); const out = await save("ONLINE");
  assert.equal(out.status, 409); assert.equal(out.json.code, "PHONEPE_NOT_CONFIGURED"); assert.ok(out.json.problems.length);
});
await test("ONLINE / BOTH / CASH save fine when configured; the response shows what the server enforces", async () => {
  phonePe(true);
  for (const m of ["ONLINE", "BOTH", "CASH"]) {
    const out = await save(m);
    assert.equal(out.status, 200, m); assert.equal(out.json.data.paymentMode, m);
    assert.deepEqual(out.json.data.paymentOptions.methods, m === "CASH" ? ["Cash"] : m === "ONLINE" ? ["Online"] : ["Cash", "Online"]);
  }
});
await test("BOTH saves without PhonePe but warns that customers see Cash only", async () => {
  phonePe(false); const out = await save("BOTH");
  assert.equal(out.status, 200); assert.ok(out.json.warnings[0].includes("Cash"));
});
await test("an invalid mode is a 400", async () => {
  phonePe(true); assert.equal((await save("EVERYTHING")).status, 400);
});

console.log("── A. CASH mode ──");
await test("cash order works; Online is refused (400); PhonePe is never called", async () => {
  phonePe(true); reset(); const w = world({ mode: "CASH" });
  const { order } = await place(w, { paymentMethod: "Cash" });
  assert.equal(order.status, "PENDING_CONFIRMATION"); assert.equal(order.paymentMethod, "Cash");
  await assert.rejects(place(w, { paymentMethod: "Online" }), (e) => e.statusCode === 400 && e.code === "PAYMENT_METHOD_NOT_ALLOWED");
  assert.equal(payCalls().length, 0); assert.equal(calls.filter((c) => c.url.includes("oauth")).length, 0, "not even a token request");
});
await test("direct API: starting a PhonePe payment for a CASH order is refused", async () => {
  phonePe(true); reset(); const w = world({ mode: "CASH" });
  const o = seedOrder(w, { status: "PENDING_CONFIRMATION", paymentMethod: "Cash" });
  const out = await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  assert.equal(out.status, 400); assert.equal(payCalls().length, 0);
});

console.log("── B. ONLINE mode ──");
await test("order starts unpaid (AWAITING_PAYMENT, not visible to staff); Cash refused", async () => {
  phonePe(true); reset(); const w = world({ mode: "ONLINE" });
  const { order } = await place(w, { paymentMethod: "Online" });
  assert.equal(order.status, "AWAITING_PAYMENT"); assert.equal(order.paymentStatus, "PENDING_VERIFICATION");
  assert.ok(order.paymentDeadline);
  await assert.rejects(place(w, { paymentMethod: "Cash" }), (e) => e.statusCode === 400);
  assert.equal(payCalls().length, 0, "placing the order does not charge anything");
});
await test("initiate → PhonePe V2 checkout URL; amount re-derived from the order; PAID only after verification → promoted", async () => {
  phonePe(true); reset(); const w = world({ mode: "ONLINE" });
  const o = seedOrder(w); payOk();
  const init = await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id, amount: 1 } });
  assert.equal(init.status, 200); assert.match(init.json.redirectUrl, /^https:\/\/mercury-uat\.phonepe\.com\//);
  const sent = payCalls()[0].body;
  assert.equal(sent.amount, 9000, "paise from order.total, never from the client");
  assert.equal(sent.paymentFlow.type, "PG_CHECKOUT");
  assert.match(sent.paymentFlow.merchantUrls.redirectUrl, /^https:\/\/app\.example\/order\//);
  assert.match(payCalls()[0].headers.Authorization, /^O-Bearer /);

  // The customer returns — the app does NOT trust the URL: PhonePe still says PENDING.
  when("/order/", statusBody("PENDING"));
  let st = await run(ctl.phonePeOrderStatus, { models: w.models, params: { orderId: o._id } });
  assert.equal(st.json.paymentStatus, "PENDING_VERIFICATION"); assert.equal(st.json.status, "AWAITING_PAYMENT");
  assert.equal(st.json.displayState, "PENDING"); assert.equal(st.json.paymentReference, "");

  // PhonePe verifies the payment → only now PAID and sent on to staff.
  when("/order/", statusBody("COMPLETED"));
  st = await run(ctl.phonePeOrderStatus, { models: w.models, params: { orderId: o._id } });
  assert.equal(st.json.paymentStatus, "PAID"); assert.equal(st.json.status, "PENDING_CONFIRMATION");
  assert.equal(st.json.displayState, "PAID"); assert.ok(st.json.paymentReference);
});
await test("the kitchen cannot receive an unpaid order: no staff/chef/customer path moves AWAITING_PAYMENT onward but a verified payment (admin keeps its existing any-status override)", async () => {
  const { validateTransition } = await import("../utils/orderStateMachine.js");
  for (const role of ["manager", "waiter", "chef", "customer"]) {
    for (const to of ["PENDING_CONFIRMATION", "CONFIRMED", "PREPARING", "READY"]) {
      assert.equal(validateTransition("AWAITING_PAYMENT", to, role).ok, false, `${role} → ${to}`);
    }
  }
  assert.equal(validateTransition("AWAITING_PAYMENT", "PENDING_CONFIRMATION", "system").ok, true);
});
await test("a FAILED payment never promotes, and the same order may be retried (no second order)", async () => {
  phonePe(true); reset(); const w = world({ mode: "ONLINE" });
  const o = seedOrder(w); payOk();
  await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  when("/order/", statusBody("FAILED"));
  const st = await run(ctl.phonePeOrderStatus, { models: w.models, params: { orderId: o._id } });
  assert.equal(st.json.paymentStatus, "PENDING_VERIFICATION"); assert.equal(st.json.status, "AWAITING_PAYMENT");
  assert.equal(st.json.displayState, "FAILED"); assert.equal(st.json.canRetry, true);
  payOk();
  const again = await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  assert.equal(again.status, 200);
  assert.equal(w.Order.docs.length, 1, "retry reuses the order");
  assert.equal(w.PaymentAttempt.docs.length, 2, "…and keeps the full attempt history");
});
await test("pending payment: an immediate second attempt is refused; after the grace period a retry is allowed", async () => {
  phonePe(true); reset(); const w = world({ mode: "ONLINE" });
  const o = seedOrder(w); payOk();
  await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  when("/order/", statusBody("PENDING"));
  const blocked = await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  assert.equal(blocked.status, 409); assert.equal(blocked.json.code, "PAYMENT_PENDING"); assert.equal(payCalls().length, 1);
  w.PaymentAttempt.docs[0].createdAt = new Date(Date.now() - PENDING_RETRY_AFTER_MS - 1000);
  payOk();
  assert.equal((await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } })).status, 200);
});
await test("a payment completed at PhonePe while 'pending' on our side is picked up before a retry (no double charge)", async () => {
  phonePe(true); reset(); const w = world({ mode: "ONLINE" });
  const o = seedOrder(w); payOk();
  await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  when("/order/", statusBody("COMPLETED"));
  const out = await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  assert.equal(out.status, 409); assert.equal(out.json.code, "ALREADY_PAID"); assert.equal(payCalls().length, 1);
});
await test("expired payment: past the deadline initiation is refused (409)", async () => {
  phonePe(true); reset(); const w = world({ mode: "ONLINE" });
  const o = seedOrder(w, { paymentDeadline: new Date(Date.now() - 1000) });
  const out = await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  assert.equal(out.status, 409); assert.equal(out.json.code, "PAYMENT_EXPIRED"); assert.equal(payCalls().length, 0);
});

console.log("── C. BOTH mode ──");
await test("cash works; online is pay-first; PhonePe is only called for the online one", async () => {
  phonePe(true); reset(); const w = world({ mode: "BOTH" });
  const cash = await place(w, { paymentMethod: "Cash" });
  assert.equal(cash.order.status, "PENDING_CONFIRMATION"); assert.equal(payCalls().length, 0);
  const online = await place(w, { paymentMethod: "Online" });
  assert.equal(online.order.status, "AWAITING_PAYMENT");
  await assert.rejects(place(w, { paymentMethod: "Bitcoin" }), (e) => e.statusCode === 400);
});
await test("admin switches BOTH → CASH while the customer's checkout is open: online order refused; an unpaid online order can't start paying", async () => {
  phonePe(true); reset(); const w = world({ mode: "BOTH" });
  const open = await place(w, { paymentMethod: "Online" }); // customer already placed it…
  w.profile.paymentMode = "CASH";                            // …then the admin changes the mode
  await assert.rejects(place(w, { paymentMethod: "Online" }), (e) => e.statusCode === 400 && e.code === "PAYMENT_METHOD_NOT_ALLOWED");
  const out = await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: open.order._id } });
  assert.equal(out.status, 409); assert.equal(out.json.code, "PAYMENT_MODE_CHANGED"); assert.equal(payCalls().length, 0);
  assert.equal((await place(w, { paymentMethod: "Cash" })).order.status, "PENDING_CONFIRMATION");
});

console.log("── PhonePe missing or down ──");
await test("credentials missing: ONLINE → 503 (no silent cash); BOTH → cash only; initiation → 503; nothing pretends to succeed", async () => {
  phonePe(false); reset();
  const online = world({ mode: "ONLINE" });
  await assert.rejects(place(online, { paymentMethod: "Cash" }), (e) => e.statusCode === 503 && e.code === "PAYMENT_ONLINE_UNAVAILABLE");
  await assert.rejects(place(online, { paymentMethod: "Online" }), (e) => e.statusCode === 503);
  assert.equal(online.Order.docs.length, 0, "no order was created");
  const both = world({ mode: "BOTH" });
  await assert.rejects(place(both, { paymentMethod: "Online" }), (e) => e.statusCode === 503);
  assert.equal((await place(both, { paymentMethod: "Cash" })).order.paymentMethod, "Cash");
  const o = seedOrder(both);
  const out = await run(ctl.initiatePhonePe, { models: both.models, body: { orderId: o._id } });
  assert.equal(out.status, 503); assert.equal(calls.length, 0);
});
await test("PhonePe API unavailable: initiation → 502, the attempt is FAILED, the order is NOT paid and stays retryable", async () => {
  phonePe(true); reset(); const w = world({ mode: "ONLINE" });
  const o = seedOrder(w);
  when("/checkout/v2/pay", Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }));
  const out = await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  assert.equal(out.status, 502);
  assert.equal(w.PaymentAttempt.docs[0].state, "FAILED");
  assert.equal(w.Order.docs[0].paymentStatus, "PENDING_VERIFICATION"); assert.equal(w.Order.docs[0].status, "AWAITING_PAYMENT");
  assert.ok(!JSON.stringify(out.json).includes(CLIENT_SECRET));
});

console.log("── webhooks / late / duplicate ──");
await test("duplicate webhook delivery after payment is idempotent (one PAID, one promotion, one attempt)", async () => {
  phonePe(true); reset(); const w = world({ mode: "ONLINE" });
  const o = seedOrder(w); payOk();
  const init = await run(ctl.initiatePhonePe, { models: w.models, body: { orderId: o._id } });
  assert.equal(init.status, 200);
  const mtid = w.PaymentAttempt.docs[0].merchantTransactionId;
  const crypto = await import("node:crypto");
  const auth = crypto.createHash("sha256").update(`${process.env.PHONEPE_WEBHOOK_USERNAME}:${process.env.PHONEPE_WEBHOOK_PASSWORD}`).digest("hex");
  when("/order/", statusBody("COMPLETED"));
  const evt = { event: "checkout.order.completed", payload: { orderId: "OMO1", merchantId: "M1", merchantOrderId: mtid, state: "COMPLETED", amount: 9000, paymentDetails: [{ transactionId: "OMT1", amount: 9000, state: "COMPLETED" }] } };
  const a = await run(ctl.phonePeWebhook, { models: w.models, body: evt, headers: { Authorization: auth }, user: null });
  const b = await run(ctl.phonePeWebhook, { models: w.models, body: evt, headers: { Authorization: auth }, user: null });
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.equal(w.Order.docs[0].paymentStatus, "PAID"); assert.equal(w.Order.docs[0].status, "PENDING_CONFIRMATION");
  assert.equal(w.PaymentAttempt.docs.filter((x) => x.state === "SUCCESS").length, 1);
  assert.equal(w.Order.docs[0].statusHistory.filter((h) => h.status === "PENDING_CONFIRMATION").length, 1, "promoted once");
  const bad = await run(ctl.phonePeWebhook, { models: w.models, body: evt, headers: { Authorization: "nope" }, user: null });
  assert.equal(bad.status, 401, "an unauthenticated webhook is rejected");
});

console.log("── canonical payment states (utils/paymentDisplayState.js) ──");
await test("every state the screens show maps correctly", () => {
  const future = new Date(Date.now() + 60_000), past = new Date(Date.now() - 60_000);
  const base = { paymentMethod: "Online", paymentStatus: "PENDING_VERIFICATION", status: "AWAITING_PAYMENT", paymentDeadline: future, payment: { state: "CREATED" } };
  const S = (o, r = []) => paymentDisplayState({ ...base, ...o }, r);
  assert.equal(S({}), "AWAITING_PAYMENT");
  assert.equal(S({ payment: { state: "PENDING" } }), "PENDING");
  assert.equal(S({ payment: { state: "FAILED" } }), "FAILED");
  assert.equal(S({ paymentDeadline: past }), "EXPIRED");
  assert.equal(S({ status: "CANCELLED", cancelReason: "Not paid in time", paymentDeadline: null }), "EXPIRED");
  assert.equal(S({ status: "CANCELLED", cancelReason: "Customer cancelled" }), "CANCELLED");
  assert.equal(S({ status: "PENDING_CONFIRMATION", paymentStatus: "PAID" }), "PAID");
  assert.equal(S({ status: "CANCELLED", paymentStatus: "PAID", paymentRecon: { reason: "LATE_PAYMENT", status: "OPEN" } }), "LATE_PAYMENT");
  assert.equal(S({ paymentStatus: "PAID", paymentRecon: { reason: "DUPLICATE_PAYMENT", status: "OPEN" } }), "DUPLICATE_PAYMENT");
  assert.equal(S({ payment: { state: "AMOUNT_MISMATCH" } }), "AMOUNT_MISMATCH");
  assert.equal(S({ paymentStatus: "PAID" }, [{ state: "PENDING" }]), "REFUND_PENDING");
  assert.equal(S({ paymentStatus: "PAID" }, [{ state: "COMPLETED" }]), "REFUNDED");
  assert.equal(S({ paymentStatus: "PAID" }, [{ state: "FAILED" }]), "PAID", "a failed refund doesn't hide the payment");
});
await test("retry rules: not when paid / cancelled / expired / flagged / young-pending; yes after failure", () => {
  const ok = { paymentMethod: "Online", status: "AWAITING_PAYMENT", paymentStatus: "PENDING_VERIFICATION", payment: { state: "FAILED" } };
  assert.equal(canRetryOnlinePayment(ok), true);
  assert.equal(canRetryOnlinePayment({ ...ok, paymentStatus: "PAID" }), false);
  assert.equal(canRetryOnlinePayment({ ...ok, status: "CANCELLED" }), false);
  assert.equal(canRetryOnlinePayment({ ...ok, paymentDeadline: new Date(Date.now() - 1) }), false);
  assert.equal(canRetryOnlinePayment({ ...ok, paymentRecon: { reason: "LATE_PAYMENT", status: "OPEN" } }), false);
  assert.equal(canRetryOnlinePayment({ ...ok, payment: { state: "PENDING" } }, { attemptAgeMs: 1000 }), false);
  assert.equal(canRetryOnlinePayment({ ...ok, payment: { state: "PENDING" } }, { attemptAgeMs: PENDING_RETRY_AFTER_MS }), true);
  assert.equal(canRetryOnlinePayment({ ...ok, paymentMethod: "Cash" }), false);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log("ALL TESTS PASSED");
