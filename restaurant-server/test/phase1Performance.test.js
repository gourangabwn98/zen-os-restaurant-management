// test/phase1Performance.test.js — Phase 1 performance fixes against a REAL
// MongoDB replica set (mongodb-memory-server on 127.0.0.1, thrown away after).
// Never reads MONGO_URI; refuses any non-local URI.
//   1.1 the duplicate-order (idempotency) lookup uses its partial unique index,
//       and duplicate protection is unchanged (replay, concurrent duplicates,
//       keyless orders, distinct keys);
//   1.3 the sidebar badge counts equal what the full dashboard produced, via
//       indexed counts only;
//   1.4 the { user, createdAt } index is declared and serves "my orders".
// Run: node test/phase1Performance.test.js
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

process.env.JWT_SECRET = "phase1-test-secret";
delete process.env.MONGO_URI;
for (const k of ["PHONEPE_MERCHANT_ID", "PHONEPE_SALT_KEY", "PHONEPE_CLIENT_ID", "PHONEPE_CLIENT_SECRET"]) delete process.env[k];

const { getModels } = await import("../config/getModels.js");
const { placeOrderTx, idempotencyKeyFilter } = await import("../services/orderService.js");
const { getDashboardStats, getDashboardCounts, BADGE_ORDER_STATUSES } = await import("../controllers/adminController.js");
const { ORDER_STATUSES } = await import("../utils/orderStateMachine.js");
const { MANUAL_INDEXES } = await import("../config/manualIndexes.js");

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok - ${name}`); }
  catch (err) { failed++; console.error(`  FAIL - ${name}\n         ${err.stack || err.message}`); }
};

const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
const uri = replSet.getUri("zen_phase1_test");
if (!/^mongodb:\/\/127\.0\.0\.1:\d+/.test(uri)) { await replSet.stop(); throw new Error(`Refusing non-local test database: ${uri}`); }
const conn = await mongoose.createConnection(uri).asPromise();
const models = getModels(conn);
await Promise.all(Object.values(models).map((m) => m.init())); // real unique indexes before racing

const planOf = (ex) => {
  const w = JSON.stringify(ex.queryPlanner.winningPlan);
  return { stages: (w.match(/"stage":"[A-Z_]+"/g) || []).map((s) => s.slice(9, -1)), indexes: (w.match(/"indexName":"[^"]+"/g) || []).map((s) => s.slice(13, -1)), docsExamined: ex.executionStats?.totalDocsExamined, keysExamined: ex.executionStats?.totalKeysExamined, nReturned: ex.executionStats?.nReturned };
};

// ── Seed ────────────────────────────────────────────────────────────────────
await models.RestaurantProfile.create({ restaurantName: "Phase1 Cafe", timezone: "Asia/Kolkata", editWindowMinutes: 3, paymentMode: "CASH" });
const customer = await models.User.create({ name: "Cust", phone: "9800000001", role: "customer", status: "Active" });
const other = await models.User.create({ name: "Other", phone: "9800000002", role: "customer", status: "Active" });
const dish = await models.MenuItem.create({ name: "Momo", price: 120, category: "Starters", tag: "Veg", isAvailable: true });
await models.Table.create({ tableNo: 1, seats: 4, status: "Active" });
// History: plenty of orders, half carrying an idempotency key, so a scan would be visible.
const hist = Array.from({ length: 3000 }, (_, i) => ({
  orderId: `H${i}`, user: i % 3 ? other._id : customer._id, items: [{ menuItem: dish._id, name: "Momo", price: 120, qty: 1 }],
  subtotal: 120, tax: 6, total: 126, source: "CUSTOMER", status: ORDER_STATUSES[i % ORDER_STATUSES.length],
  paymentStatus: "PAID", createdAt: new Date(Date.now() - i * 3600e3), ...(i % 2 ? { idempotencyKey: `hist-${i}` } : {}),
}));
await conn.collection("orders").insertMany(hist);

const reqFor = (user) => ({ user, models, db: conn, headers: {}, tenantKey: "zen_phase1_test" });
const body = (key, extra = {}) => ({ items: [{ menuItemId: String(dish._id), qty: 1 }], orderType: "TAKEAWAY", customerName: "Cust", ...(key !== undefined ? { idempotencyKey: key } : {}), ...extra });
const countKey = (key) => models.Order.countDocuments({ idempotencyKey: key });

try {
  // ── 1.1 duplicate-order lookup ───────────────────────────────────────────
  await test("1.1 the duplicate-order lookup uses the idempotencyKey partial unique index (no collection scan)", async () => {
    const p = planOf(await models.Order.findOne(idempotencyKeyFilter("brand-new-key")).explain("executionStats"));
    assert.ok(p.indexes.includes("idempotencyKey_str_unique"), `plan: ${p.stages.join(">")} ${p.indexes}`);
    assert.ok(!p.stages.includes("COLLSCAN"), p.stages.join(">"));
    assert.equal(p.docsExamined, 0);
  });

  await test("1.1 …and the OLD query shape really did scan the collection (documents the root cause)", async () => {
    const p = planOf(await models.Order.findOne({ idempotencyKey: "brand-new-key" }).explain("executionStats"));
    assert.ok(p.stages.includes("COLLSCAN"), `expected COLLSCAN, got ${p.stages.join(">")}`);
    assert.ok(p.docsExamined >= 3000, String(p.docsExamined));
  });

  await test("1.1 the indexed lookup finds an existing key (same result as before)", async () => {
    const viaNew = await models.Order.findOne(idempotencyKeyFilter("hist-7")).lean();
    const viaOld = await models.Order.findOne({ idempotencyKey: "hist-7" }).lean();
    assert.ok(viaNew); assert.equal(String(viaNew._id), String(viaOld._id));
  });

  await test("1.1 normal order creation: a new key creates exactly one order", async () => {
    const r = await placeOrderTx({ req: reqFor(customer), body: body("k-normal") });
    assert.equal(r.alreadyExisted, false);
    assert.equal(await countKey("k-normal"), 1);
  });

  await test("1.1 duplicate submission (same key, sequential) returns the SAME order, creates nothing", async () => {
    const first = await placeOrderTx({ req: reqFor(customer), body: body("k-replay") });
    const again = await placeOrderTx({ req: reqFor(customer), body: body("k-replay") });
    assert.equal(again.alreadyExisted, true);
    assert.equal(String(again.order._id), String(first.order._id));
    assert.equal(await countKey("k-replay"), 1);
  });

  await test("1.1 concurrent duplicate submissions (10 at once, same key) → exactly one order; every caller gets it", async () => {
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => placeOrderTx({ req: reqFor(customer), body: body("k-race") })));
    const ok = results.filter((r) => r.status === "fulfilled").map((r) => r.value);
    assert.equal(await countKey("k-race"), 1, "exactly one order persisted");
    assert.equal(ok.length, 10, `all callers answered: ${results.filter((r) => r.status === "rejected").map((r) => r.reason?.message)}`);
    const ids = new Set(ok.map((r) => String(r.order._id)));
    assert.equal(ids.size, 1, "all callers see the same order");
    assert.equal(ok.filter((r) => !r.alreadyExisted).length, 1, "exactly one caller created it");
  });

  await test("1.1 keyless orders are never treated as duplicates of each other", async () => {
    const before = await models.Order.countDocuments({ user: customer._id, idempotencyKey: { $exists: false } });
    const a = await placeOrderTx({ req: reqFor(customer), body: body(undefined) });
    const b = await placeOrderTx({ req: reqFor(customer), body: body(undefined) });
    assert.notEqual(String(a.order._id), String(b.order._id));
    assert.equal(a.alreadyExisted, false); assert.equal(b.alreadyExisted, false);
    assert.equal(await models.Order.countDocuments({ user: customer._id, idempotencyKey: { $exists: false } }), before + 2);
  });

  await test("1.1 different keys → different orders", async () => {
    const a = await placeOrderTx({ req: reqFor(customer), body: body("k-diff-1") });
    const b = await placeOrderTx({ req: reqFor(customer), body: body("k-diff-2") });
    assert.notEqual(String(a.order._id), String(b.order._id));
  });

  // Hardening §2 (doc 14) deliberately changed this: another customer's
  // replay used to RECEIVE the original order; now it gets 409 with no order
  // data. The duplicate-protection half of the assertion is unchanged.
  await test("1.1 another customer replaying someone's key creates no new order and gets 409 without the order (was: got the order)", async () => {
    await placeOrderTx({ req: reqFor(customer), body: body("k-global") });
    await assert.rejects(placeOrderTx({ req: reqFor(other), body: body("k-global") }), (e) => e.statusCode === 409 && e.code === "IDEMPOTENCY_KEY_CONFLICT" && !e.order);
    assert.equal(await countKey("k-global"), 1);
  });

  await test("1.1 a numeric key is cast to a string exactly as before (same lookup result, still indexed)", async () => {
    const a = await placeOrderTx({ req: reqFor(customer), body: body(12345) });
    const b = await placeOrderTx({ req: reqFor(customer), body: body(12345) });
    assert.equal(b.alreadyExisted, true); assert.equal(String(a.order._id), String(b.order._id));
    assert.equal(await countKey("12345"), 1);
  });

  // ── 1.3 sidebar counts ───────────────────────────────────────────────────
  const call = async (fn, user) => { let out, code = 200; await fn({ ...reqFor(user), query: {} }, { status(c) { code = c; return this; }, json(d) { out = d; } }); return { code, out }; };
  const admin = await models.User.create({ name: "Admin", phone: "9800000009", role: "admin", isAdmin: true, status: "Active" });

  await test("1.3 badge statuses = every status except the terminal ones (COMPLETED, CANCELLED)", async () => {
    assert.deepEqual([...ORDER_STATUSES].filter((s) => !BADGE_ORDER_STATUSES.includes(s)).sort(), ["CANCELLED", "COMPLETED"]);
  });

  await test("1.3 sidebar counts == the badge the full dashboard produced (same number, same per-status counts)", async () => {
    const full = await call(getDashboardStats, admin);
    const lite = await call(getDashboardCounts, admin);
    assert.equal(full.code, 200); assert.equal(lite.code, 200);
    const badge = (rows) => rows.filter((s) => s._id !== "COMPLETED" && s._id !== "CANCELLED").reduce((n, s) => n + (s.count || 0), 0);
    assert.equal(badge(lite.out.ordersByStatus), badge(full.out.ordersByStatus));
    assert.equal(lite.out.activeOrders, badge(full.out.ordersByStatus));
    for (const row of lite.out.ordersByStatus) {
      assert.equal(row.count, full.out.ordersByStatus.find((r) => r._id === row._id)?.count, row._id);
    }
    assert.equal(lite.out.stats.totalTables, full.out.stats.totalTables);
  });

  await test("1.3 the full dashboard response is unchanged in shape (all-time revenue still there)", async () => {
    const full = await call(getDashboardStats, admin);
    for (const k of ["totalUsers", "totalItems", "totalOrders", "totalInvoices", "totalRevenue", "todayOrders", "todayRevenue", "totalTables"]) assert.ok(k in full.out.stats, k);
    assert.ok(Array.isArray(full.out.ordersByStatus)); assert.ok(Array.isArray(full.out.weeklyRevenue));
  });

  await test("1.3 each sidebar count is an index-only COUNT_SCAN (reads no order documents)", async () => {
    for (const s of BADGE_ORDER_STATUSES) {
      const ex = await conn.db.command({ explain: { count: "orders", query: { status: s } }, verbosity: "executionStats" });
      const w = JSON.stringify(ex.queryPlanner.winningPlan);
      assert.ok(w.includes("COUNT_SCAN"), `${s}: ${w.slice(0, 200)}`);
      assert.equal(ex.executionStats.totalDocsExamined, 0, s);
    }
  });

  // ── 1.4 customer index ───────────────────────────────────────────────────
  // Hardening (doc 16): the index moved from a schema declaration (which
  // Mongoose autoIndex would build on deploy) to config/manualIndexes.js.
  await test("1.4 { user: 1, createdAt: -1 } is NOT auto-declared (a deploy can't build it) and IS in the manual-index spec", async () => {
    assert.ok(!models.Order.schema.indexes().some(([k]) => JSON.stringify(k) === JSON.stringify({ user: 1, createdAt: -1 })));
    assert.ok(!(await conn.collection("orders").indexes()).some((i) => i.name === "user_1_createdAt_-1"), "models.init() must not have built it");
    const spec = MANUAL_INDEXES.find((m) => m.collection === "orders" && JSON.stringify(m.key) === JSON.stringify({ user: 1, createdAt: -1 }));
    assert.ok(spec); assert.equal(spec.options.name, "user_1_createdAt_-1");
    await conn.collection(spec.collection).createIndex(spec.key, spec.options); // built by hand, as the guide says
  });

  await test("1.4 'my orders' (user filter, newest first, limit 20) uses the manually built index: docs examined == returned", async () => {
    const p = planOf(await models.Order.find({ user: customer._id }).sort({ createdAt: -1 }).limit(20).explain("executionStats"));
    assert.ok(p.indexes.includes("user_1_createdAt_-1"), p.indexes.join(","));
    assert.equal(p.docsExamined, p.nReturned);
  });
} finally {
  await conn.close();
  await replSet.stop();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
