// test/securityHardening.test.js — pre-production hardening (docs/performance-audit/14)
// against a REAL MongoDB replica set (mongodb-memory-server, 127.0.0.1 only).
//   §1 GET /api/orders/:id and the PhonePe status/initiate endpoints never give
//      an order (or customer PII) to an unauthenticated caller; the signed
//      payment-return token unlocks ONLY the PII-free payment status.
//   §2 an idempotency replay returns the original order ONLY to the identity
//      that placed it; duplicate protection is unchanged (sequential replay,
//      network retry, concurrency, payment retry, two restaurants).
// Never reads MONGO_URI; never calls PhonePe (the fake credentials below only
// make isPhonePeConfigured() true inside this process — no request is sent).
// Run: node test/securityHardening.test.js
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "hardening-test-secret";
delete process.env.MONGO_URI;
for (const k of ["PHONEPE_CLIENT_ID", "PHONEPE_CLIENT_SECRET", "PHONEPE_API_VERSION"]) delete process.env[k];
const phonePe = (on) => { if (on) { process.env.PHONEPE_MERCHANT_ID = "TESTMERCHANT"; process.env.PHONEPE_SALT_KEY = "test-salt"; } else { delete process.env.PHONEPE_MERCHANT_ID; delete process.env.PHONEPE_SALT_KEY; } };
phonePe(false);

const { getModels } = await import("../config/getModels.js");
const { placeOrderTx } = await import("../services/orderService.js");
const { getOrderById } = await import("../controllers/orderController.js");
const { phonePeOrderStatus, initiatePhonePe } = await import("../controllers/paymentController.js");
const { signGuestOrderToken, signPaymentReturnToken, verifyPaymentReturnToken, PAYMENT_RETURN_TTL_MS } = await import("../utils/guestOrderToken.js");

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok - ${name}`); }
  catch (err) { failed++; console.error(`  FAIL - ${name}\n         ${err.stack || err.message}`); }
};

const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
const open = async (db) => {
  const uri = replSet.getUri(db);
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+/.test(uri)) throw new Error(`Refusing non-local test database: ${uri}`);
  const conn = await mongoose.createConnection(uri).asPromise();
  const models = getModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));
  return { conn, models };
};
const A = await open("zen_hardening_a");
const B = await open("zen_hardening_b"); // a second restaurant = a second database (CLAUDE.md rule 1)

const seed = async ({ models }, tag) => {
  await models.RestaurantProfile.create({ restaurantName: `Cafe ${tag}`, timezone: "Asia/Kolkata", editWindowMinutes: 3, paymentMode: "CASH" });
  const mk = (o) => models.User.create({ status: "Active", ...o });
  const n = tag === "A" ? "1" : "2";
  return {
    owner: await mk({ name: `Owner ${tag} Secretname`, phone: `97${n}0000001`, email: `owner${tag}@example.test`, role: "customer" }),
    other: await mk({ name: `Other ${tag}`, phone: `97${n}0000002`, role: "customer" }),
    admin: await mk({ name: `Admin ${tag}`, phone: `97${n}0000003`, role: "admin", isAdmin: true }),
    manager: await mk({ name: `Manager ${tag}`, phone: `97${n}0000004`, role: "manager" }),
    waiter: await mk({ name: `Waiter ${tag}`, phone: `97${n}0000005`, role: "waiter" }),
    chef: await mk({ name: `Chef ${tag}`, phone: `97${n}0000006`, role: "chef" }),
    rider: await mk({ name: `Rider ${tag}`, phone: `97${n}0000007`, role: "delivery" }),
    dish: await models.MenuItem.create({ name: `Momo ${tag}`, price: 120, category: "Starters", tag: "Veg", isAvailable: true }),
  };
};
const UA = await seed(A, "A");
const UB = await seed(B, "B");

const reqOf = (R, user, headers = {}, extra = {}) => ({ user, models: R.models, db: R.conn, headers, tenantKey: "t", params: {}, body: {}, query: {}, ...extra });
const call = async (handler, req) => {
  let code = 200, body;
  await handler(req, { status(c) { code = c; return this; }, json(d) { body = d; return this; } });
  return { code, body: body && JSON.parse(JSON.stringify(body)) };
};
const place = (R, user, key, extra = {}) => placeOrderTx({ req: reqOf(R, user), body: { items: [{ menuItemId: String((R === A ? UA : UB).dish._id), qty: 1 }], orderType: "TAKEAWAY", customerName: user.name, customerPhone: user.phone, ...(key !== undefined ? { idempotencyKey: key } : {}), ...extra } });
const count = (R, key) => R.models.Order.countDocuments({ idempotencyKey: key });
const PII = (o) => [UA.owner.phone, UA.owner.name, UA.owner.email].filter((x) => JSON.stringify(o ?? {}).includes(x));

try {
  const { order: mine } = await place(A, UA.owner, "k-view");
  const { order: theirs } = await place(A, UA.other, "k-view-2");
  const id = String(mine._id);
  const getOrder = (user, headers) => call(getOrderById, reqOf(A, user, headers, { params: { id } }));

  // ── §1 GET /api/orders/:id ─────────────────────────────────────────────
  await test("§1 unauthenticated, no token → 401 ORDER_LOGIN_REQUIRED and NO order data / PII", async () => {
    const r = await getOrder(null, {});
    assert.equal(r.code, 401); assert.equal(r.body.code, "ORDER_LOGIN_REQUIRED");
    assert.equal(r.body._id, undefined); assert.deepEqual(PII(r.body), []);
  });
  await test("§1 unauthenticated with a forged / wrong-order / login-JWT-as-guest token → 403, no PII", async () => {
    const loginJwt = jwt.sign({ id: String(UA.owner._id) }, process.env.JWT_SECRET, { expiresIn: "1h" }); // a real login token, wrong purpose
    for (const t of ["forged.token.x", signGuestOrderToken(theirs._id), loginJwt]) {
      const r = await getOrder(null, { "x-guest-order-token": t });
      assert.equal(r.code, 403, t); assert.deepEqual(PII(r.body), []);
    }
  });
  await test("§1 the payment-return token does NOT unlock the full order", async () => {
    const r = await getOrder(null, { "x-payment-return-token": signPaymentReturnToken(id) });
    assert.equal(r.code, 401); assert.deepEqual(PII(r.body), []);
  });
  await test("§1 unauthenticated with this order's valid guest token → 200 (guest tracking preserved)", async () => {
    const r = await getOrder(null, { "x-guest-order-token": signGuestOrderToken(id) });
    assert.equal(r.code, 200); assert.equal(r.body._id, id);
  });
  await test("§1 the owner reads its own order (200); another customer → 403 without PII", async () => {
    assert.equal((await getOrder(UA.owner)).code, 200);
    const r = await getOrder(UA.other); assert.equal(r.code, 403); assert.deepEqual(PII(r.body), []);
  });
  await test("§1 existing role rules: admin / manager / waiter 200; chef and rider 403", async () => {
    for (const u of [UA.admin, UA.manager, UA.waiter]) assert.equal((await getOrder(u)).code, 200, u.role);
    for (const u of [UA.chef, UA.rider]) assert.equal((await getOrder(u)).code, 403, u.role);
  });
  await test("§1 restaurant scope: restaurant B's admin, on B's database, cannot find A's order (404)", async () => {
    const r = await call(getOrderById, reqOf(B, UB.admin, {}, { params: { id } }));
    assert.equal(r.code, 404);
  });

  // ── §1 PhonePe status (return page) and initiate ───────────────────────
  const status = (user, headers, orderId = id) => call(phonePeOrderStatus, reqOf(A, user, headers, { params: { orderId } }));
  const ALLOWED_STATUS_KEYS = ["status", "paymentStatus", "paymentMethod", "paymentState", "displayState", "canRetry", "orderNumber", "total", "paymentDeadline", "paymentReference"];
  await test("§1 payment status: unauthenticated without any token → 401", async () => {
    assert.equal((await status(null, {})).code, 401);
  });
  await test("§1 payment status with this order's payment-return token → 200, ONLY payment fields, no PII", async () => {
    const r = await status(null, { "x-payment-return-token": signPaymentReturnToken(id) });
    assert.equal(r.code, 200);
    assert.deepEqual(Object.keys(r.body).sort(), [...ALLOWED_STATUS_KEYS].sort());
    assert.deepEqual(PII(r.body), []);
    assert.equal(r.body.orderNumber, mine.orderId);
  });
  await test("§1 payment-return token: other order / expired / tampered → 401", async () => {
    assert.equal((await status(null, { "x-payment-return-token": signPaymentReturnToken(theirs._id) })).code, 401);
    const old = signPaymentReturnToken(id, Date.now() - PAYMENT_RETURN_TTL_MS - 1000);
    assert.equal(verifyPaymentReturnToken(old, id), false);
    assert.equal((await status(null, { "x-payment-return-token": old })).code, 401);
    const good = signPaymentReturnToken(id); const bad = good.slice(0, -2) + (good.endsWith("A") ? "BB" : "AA");
    assert.equal((await status(null, { "x-payment-return-token": bad })).code, 401);
  });
  await test("§1 payment status: owner and staff unchanged (200); another customer 403 even with a return token", async () => {
    assert.equal((await status(UA.owner, {})).code, 200);
    assert.equal((await status(UA.admin, {})).code, 200);
    assert.equal((await status(UA.other, { "x-payment-return-token": signPaymentReturnToken(id) })).code, 403);
  });
  await test("§1 token format: short, single-order, expires after 2 h", async () => {
    const t = signPaymentReturnToken(id);
    assert.ok(t.length < 60, String(t.length));
    assert.ok(verifyPaymentReturnToken(t, id)); assert.ok(!verifyPaymentReturnToken(t, String(theirs._id)));
    assert.ok(!verifyPaymentReturnToken(t, id, Date.now() + PAYMENT_RETURN_TTL_MS + 1000));
  });
  await test("§1 return token carries no PII and no order id — only an expiry and a MAC", async () => {
    const t = signPaymentReturnToken(id);
    assert.match(t, /^[0-9a-z]+.[A-Za-z0-9_-]{43}$/);
    for (const x of [id, mine.orderId, UA.owner.phone, UA.owner.name, UA.owner.email]) assert.ok(!t.includes(x), x);
    const exp = parseInt(t.split(".")[0], 36) * 1000;
    assert.ok(Math.abs(exp - (Date.now() + PAYMENT_RETURN_TTL_MS)) < 5000, "expiry = now + 2 h, decided by the server");
  });
  await test("§1 return token is signed with the server secret: the same token shape minted with another secret is refused", async () => {
    const saved = process.env.JWT_SECRET;
    process.env.JWT_SECRET = "a-different-secret";
    const foreign = signPaymentReturnToken(id);
    process.env.JWT_SECRET = saved;
    assert.equal(verifyPaymentReturnToken(foreign, id), false);
    assert.equal((await status(null, { "x-payment-return-token": foreign })).code, 401);
  });
  await test("§1 extending the expiry in the token breaks the MAC (expiry can't be forged client-side)", async () => {
    const t = signPaymentReturnToken(id, Date.now() - PAYMENT_RETURN_TTL_MS - 1000); // already expired
    const [, mac] = t.split(".");
    const later = (Math.floor(Date.now() / 1000) + 3600).toString(36);
    assert.equal(verifyPaymentReturnToken(`${later}.${mac}`, id), false);
  });
  await test("§1 initiate PhonePe: unauthenticated (even with a return token) → 401 before any gateway call", async () => {
    phonePe(true);
    try {
      for (const headers of [{}, { "x-payment-return-token": signPaymentReturnToken(id) }]) {
        const r = await call(initiatePhonePe, reqOf(A, null, headers, { body: { orderId: id } }));
        assert.equal(r.code, 401);
      }
    } finally { phonePe(false); }
  });

  // ── §2 idempotency ──────────────────────────────────────────────────────
  await test("§2 same customer replay → the original order, nothing new", async () => {
    const a = await place(A, UA.owner, "k-same");
    const b = await place(A, UA.owner, "k-same");
    assert.equal(b.alreadyExisted, true); assert.equal(String(b.order._id), String(a.order._id));
    assert.equal(await count(A, "k-same"), 1);
  });
  await test("§2 network retry (response lost, same request re-sent twice later) → same order each time", async () => {
    const first = await place(A, UA.owner, "k-net");
    for (let i = 0; i < 2; i++) {
      const again = await place(A, UA.owner, "k-net");
      assert.equal(String(again.order._id), String(first.order._id));
    }
    assert.equal(await count(A, "k-net"), 1);
  });
  await test("§2 different customer replay → 409 IDEMPOTENCY_KEY_CONFLICT, no order data, no new order", async () => {
    await place(A, UA.owner, "k-steal");
    const err = await place(A, UA.other, "k-steal").then(() => null, (e) => e);
    assert.ok(err); assert.equal(err.statusCode, 409); assert.equal(err.code, "IDEMPOTENCY_KEY_CONFLICT");
    assert.equal(err.order, undefined); assert.deepEqual(PII({ message: err.message }), []);
    assert.equal(await count(A, "k-steal"), 1);
  });
  await test("§2 a staff member replaying a customer's key → 409 as well (replay is per identity, not per role)", async () => {
    await place(A, UA.owner, "k-staff");
    await assert.rejects(place(A, UA.waiter, "k-staff"), (e) => e.statusCode === 409);
  });
  await test("§2 concurrent: 10 simultaneous submissions by the same customer → exactly 1 order, all get it", async () => {
    const rs = await Promise.all(Array.from({ length: 10 }, () => place(A, UA.owner, "k-conc")));
    assert.equal(await count(A, "k-conc"), 1);
    assert.equal(new Set(rs.map((r) => String(r.order._id))).size, 1);
    assert.equal(rs.filter((r) => !r.alreadyExisted).length, 1);
  });
  await test("§2 concurrent race between two customers on one key → 1 order; only its owner sees it; the other gets 409", async () => {
    const rs = await Promise.allSettled([...Array(5)].flatMap(() => [place(A, UA.owner, "k-race2"), place(A, UA.other, "k-race2")]));
    assert.equal(await count(A, "k-race2"), 1);
    const doc = await A.models.Order.findOne({ idempotencyKey: "k-race2" }).lean();
    for (const r of rs) {
      if (r.status === "fulfilled") assert.equal(String(r.value.order.user), String(doc.user), "a success is always the owner's own order");
      else assert.equal(r.reason.statusCode, 409);
    }
    assert.ok(rs.some((r) => r.status === "fulfilled"));
  });
  await test("§2 different restaurant: the same key in restaurant B is independent (own order, own replay)", async () => {
    const a = await place(A, UA.owner, "k-two-restaurants");
    const b = await place(B, UB.owner, "k-two-restaurants");
    assert.notEqual(String(a.order._id), String(b.order._id));
    assert.equal(b.alreadyExisted, false);
    assert.equal(String((await place(B, UB.owner, "k-two-restaurants")).order._id), String(b.order._id));
    assert.equal(await count(A, "k-two-restaurants"), 1); assert.equal(await count(B, "k-two-restaurants"), 1);
  });
  await test("§2 keyless orders are still never merged", async () => {
    const x = await place(A, UA.owner, undefined); const y = await place(A, UA.owner, undefined);
    assert.notEqual(String(x.order._id), String(y.order._id));
  });
  await test("§2 payment retry: a pay-first (online) order replayed by its owner → same AWAITING_PAYMENT order, no 2nd order, no payment attempt created; another customer → 409", async () => {
    await A.models.RestaurantProfile.updateOne({}, { $set: { paymentMode: "ONLINE" } });
    phonePe(true);
    try {
      const first = await place(A, UA.owner, "k-pay", { paymentMethod: "Online" });
      assert.equal(first.order.status, "AWAITING_PAYMENT");
      const again = await place(A, UA.owner, "k-pay", { paymentMethod: "Online" });
      assert.equal(String(again.order._id), String(first.order._id)); assert.equal(again.alreadyExisted, true);
      assert.equal(again.order.status, "AWAITING_PAYMENT"); assert.equal(again.order.paymentStatus, "PENDING_VERIFICATION");
      assert.equal(await count(A, "k-pay"), 1);
      assert.equal(await A.models.PaymentAttempt.countDocuments({ order: first.order._id }), 0);
      await assert.rejects(place(A, UA.other, "k-pay", { paymentMethod: "Online" }), (e) => e.statusCode === 409);
    } finally { phonePe(false); await A.models.RestaurantProfile.updateOne({}, { $set: { paymentMode: "CASH" } }); }
  });
} finally {
  await A.conn.close(); await B.conn.close(); await replSet.stop();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
