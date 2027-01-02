// Local, synthetic performance benchmark for Zen OS.
// - In-memory MongoDB replica set (mongodb-memory-server), 127.0.0.1 only.
// - The REAL restaurant-server/server.js, started unmodified against it, with
//   preload.mjs for instrumentation. cwd = this folder, so the repo .env (and
//   with it the production MONGO_URI / any gateway secrets) is never loaded.
// Usage: node bench.mjs <historicOrders> <outFile>
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import http from "node:http";
import zlib from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../../..");
const SERVER_DIR = (process.env.BENCH_SERVER_DIR || path.join(REPO, "restaurant-server")).split(path.sep).join("/");
const ADMIN_DIR = (process.env.BENCH_ADMIN_DIR || path.join(REPO, "admin")).split(path.sep).join("/");
const LOCAL_MONGOD = path.join(SERVER_DIR, "node_modules/.cache/mongodb-memory-server/mongod-x64-win32-7.0.24.exe");
if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(LOCAL_MONGOD)) { process.env.MONGOMS_SYSTEM_BINARY = LOCAL_MONGOD; process.env.MONGOMS_VERSION ||= "7.0.24"; }
const HIST = Number(process.argv[2] || 10000);
const OUT = process.argv[3] || path.join(HERE, `results-${HIST}.json`);
const PORT = 5099, STATS_PORT = 5199;
const JWT_SECRET = "local-bench-secret-not-production-0123456789abcdef";

const sreq = createRequire(SERVER_DIR + "/package.json");
const areq = createRequire(ADMIN_DIR + "/package.json");
const { MongoMemoryReplSet } = sreq("mongodb-memory-server");
const mongoose = sreq("mongoose");
const jwt = sreq("jsonwebtoken");
const { io: ioc } = areq("socket.io-client");

delete process.env.MONGO_URI;
process.env.JWT_SECRET = JWT_SECRET;
const { getModels } = await import(pathToFileURL(SERVER_DIR + "/config/getModels.js").href);

const pct = (arr, p) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)].toFixed(2); };
const summary = (arr) => ({ n: arr.length, p50: pct(arr, 50), p95: pct(arr, 95), p99: pct(arr, 99), max: arr.length ? +Math.max(...arr).toFixed(2) : null, mean: arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : null });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = { historicOrders: HIST, startedAt: new Date().toISOString(), node: process.version };

// ── 1. Database ─────────────────────────────────────────────────────────────
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
const uri = replSet.getUri("zen_perf_bench");
if (!/^mongodb:\/\/127\.0\.0\.1:\d+/.test(uri)) throw new Error("refusing non-local uri");
const conn = await mongoose.createConnection(uri).asPromise();
const models = getModels(conn);
await Promise.all(Object.values(models).map((m) => m.init()));
// Manual indexes (restaurant-server/config/manualIndexes.js) are NOT built by
// Mongoose; build them here like an operator would (BENCH_MANUAL_INDEXES=0 to skip).
if (process.env.BENCH_MANUAL_INDEXES !== "0" && fs.existsSync(SERVER_DIR + "/config/manualIndexes.js")) {
  const { MANUAL_INDEXES } = await import(pathToFileURL(SERVER_DIR + "/config/manualIndexes.js").href);
  for (const m of MANUAL_INDEXES) await conn.collection(m.collection).createIndex(m.key, m.options);
}

// ── 2. Seed ─────────────────────────────────────────────────────────────────
const tSeed = performance.now();
const LAT = 22.5726, LNG = 88.3639;
await models.RestaurantProfile.create({
  restaurantName: "Bench Cafe", latitude: LAT, longitude: LNG, dineInRange: 500, timezone: "Asia/Kolkata",
  editWindowMinutes: 0, paymentMode: "CASH", gstRate: 5,
});
const admin = await models.User.create({ name: "Admin", phone: "9100000001", role: "admin", isAdmin: true, status: "Active" });
const waiter = await models.User.create({ name: "Waiter", phone: "9100000002", role: "waiter", waiterName: "Waiter", status: "Active" });
const chef = await models.User.create({ name: "Chef", phone: "9100000003", role: "chef", status: "Active" });
const customers = await models.User.insertMany(Array.from({ length: 2000 }, (_, i) => ({ name: `Cust ${i}`, phone: `98${String(i).padStart(8, "0")}`, role: "customer", status: "Active" })));
await models.AttendanceSession.create({ employee: waiter._id, role: "waiter", status: "OPEN", presenceStatus: "ONLINE", loginAt: new Date() });
await models.AttendanceSession.create({ employee: chef._id, role: "chef", status: "OPEN", presenceStatus: "ONLINE", loginAt: new Date() });
await models.Table.insertMany(Array.from({ length: 25 }, (_, i) => ({ tableNo: i + 1, seats: 4, status: "Active", qrToken: `qr${i + 1}` })));
const SECTIONS = ["Breakfast", "Starters", "Main Course", "Noodles", "Rice", "Breads", "Beverages", "Sweets"];
const menu = await models.MenuItem.insertMany(Array.from({ length: 120 }, (_, i) => ({
  name: `Dish ${i}`, price: 60 + (i % 20) * 15, category: SECTIONS[i % SECTIONS.length], tag: i % 3 ? "Veg" : "Non Veg",
  isAvailable: true, description: "A reasonably long menu description used to make the payload realistic for the benchmark.",
  image: `https://res.cloudinary.com/demo/image/upload/v1/dish_${i}.jpg`,
})));

const actor = (u, role) => ({ id: u._id, role, name: u.name });
const DAYS = Math.max(1, Math.ceil(HIST / 200));
const now = Date.now();
const mkHistoric = (i) => {
  const created = new Date(now - 86400000 - Math.floor(Math.random() * DAYS * 86400000));
  const lines = Array.from({ length: 2 + (i % 3) }, (_, k) => { const m = menu[(i * 7 + k) % menu.length]; return { menuItem: m._id, name: m.name, price: m.price, qty: 1 + (k % 2), notes: "", addons: [], makingCost: Math.round(m.price * 0.35) }; });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const tax = Math.round(subtotal * 0.05);
  const cancelled = i % 17 === 0;
  const cust = customers[i % customers.length];
  const status = cancelled ? "CANCELLED" : "COMPLETED";
  const t = (m) => new Date(created.getTime() + m * 60000);
  const hist = cancelled ? ["PENDING_CONFIRMATION", "CANCELLED"] : ["PENDING_CONFIRMATION", "CONFIRMED", "PREPARING", "READY", "DELIVERED", "COMPLETED"];
  return {
    orderId: `H${String(i).padStart(7, "0")}`, user: cust._id, isGuest: false, items: lines, subtotal, tax, serviceCharge: 0, discount: 0, total: subtotal + tax,
    guestName: cust.name, guestPhone: cust.phone, orderType: i % 4 ? "DINE_IN" : "TAKEAWAY", tableNo: i % 4 ? 1 + (i % 25) : null,
    tableName: "", diningArea: "", source: i % 2 ? "CUSTOMER" : "WAITER", createdBy: actor(cust, "CUSTOMER"),
    status, paymentMethod: i % 3 ? "Cash" : "Online", paymentStatus: cancelled ? "PENDING_VERIFICATION" : "PAID", billStatus: cancelled ? "OPEN" : "SETTLED",
    confirmedAt: t(1), preparingAt: t(4), readyAt: t(15), deliveredAt: t(18), completedAt: t(50), paidAt: cancelled ? null : t(49),
    confirmedBy: actor(waiter, "WAITER"), preparedBy: actor(chef, "CHEF"), readyBy: actor(chef, "CHEF"),
    statusHistory: hist.map((s, k) => ({ status: s, changedBy: actor(waiter, "WAITER"), changedAt: t(k * 5), note: "" })),
    stockDeductions: lines.map((l) => ({ inventoryItem: new mongoose.Types.ObjectId(), name: `Ingredient of ${l.name}`, qty: 0.2, unit: "kg" })),
    priority: "NORMAL", notes: "", createdAt: created, updatedAt: t(50), __v: 0, revision: 0,
  };
};
const coll = conn.collection("orders");
for (let i = 0; i < HIST; i += 5000) {
  await coll.insertMany(Array.from({ length: Math.min(5000, HIST - i) }, (_, k) => mkHistoric(i + k)), { ordered: false });
}
// today: 120 finished + 15 live
const today = [];
for (let i = 0; i < 135; i++) { const o = mkHistoric(HIST + i); o.createdAt = new Date(now - Math.floor(Math.random() * 8 * 3600000)); o.orderId = `T${i}`; if (i >= 120) { o.status = ["CONFIRMED", "PREPARING", "READY", "DELIVERED"][i % 4]; o.paymentStatus = "PENDING_VERIFICATION"; o.billStatus = "OPEN"; } today.push(o); }
await coll.insertMany(today);
results.seed = { ms: Math.round(performance.now() - tSeed), orders: await coll.estimatedDocumentCount(), avgOrderBytes: (await conn.db.command({ collStats: "orders" })).avgObjSize, collectionBytes: (await conn.db.command({ collStats: "orders" })).size };
console.log("seeded", results.seed);

// ── 3. Start the real server ────────────────────────────────────────────────
const env = { ...process.env, MONGO_URI: uri, JWT_SECRET, PORT: String(PORT), STATS_PORT: String(STATS_PORT), SERVER_DIR, NODE_ENV: "production" };
for (const k of Object.keys(env)) if (/^(PHONEPE|TWILIO|MSG91|FIREBASE|CLOUDINARY|DEPLOYMENT_MODE|DISABLE_BACKGROUND)/.test(k)) delete env[k];
// Throwaway, locally generated credential so firebase-admin's import-time init passes. Never used to call Firebase.
{ const { privateKey } = (await import("node:crypto")).generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  Object.assign(env, { FIREBASE_PROJECT_ID: "local-bench", FIREBASE_CLIENT_EMAIL: "bench@local-bench.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: privateKey }); }
const tSpawn = performance.now();
const child = spawn(process.execPath, ["--import", pathToFileURL(path.join(HERE, "preload.mjs")).href, SERVER_DIR + "/server.js"], { cwd: HERE, env, stdio: ["ignore", "pipe", "pipe"] });
let serverLog = "";
child.stdout.on("data", (d) => { serverLog += d; });
child.stderr.on("data", (d) => { serverLog += d; });
child.on("exit", (code) => { console.error("SERVER EXITED", code, "\n", serverLog.slice(-4000)); });

const request = (method, p, { token, body, gzip = true } = {}) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const t = performance.now();
  const r = http.request({ host: "127.0.0.1", port: PORT, method, path: p, headers: {
    ...(token ? { authorization: `Bearer ${token}` } : {}), ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}), ...(gzip ? { "accept-encoding": "gzip" } : {}),
  } }, (res) => {
    const chunks = []; res.on("data", (c) => chunks.push(c)); res.on("end", () => {
      const wire = Buffer.concat(chunks); const ms = performance.now() - t;
      const raw = res.headers["content-encoding"] === "gzip" ? zlib.gunzipSync(wire) : wire;
      let json = null; try { json = JSON.parse(raw.toString()); } catch { /* not json */ }
      resolve({ status: res.statusCode, ms, wireBytes: wire.length, rawBytes: raw.length, json, headers: res.headers, tEnd: performance.now(), tStart: t });
    });
  });
  r.on("error", reject); if (data) r.write(data); r.end();
});
const stats = () => new Promise((resolve, reject) => http.get({ host: "127.0.0.1", port: STATS_PORT, path: "/stats" }, (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => resolve(JSON.parse(s))); }).on("error", reject));
const resetStats = () => new Promise((resolve, reject) => http.get({ host: "127.0.0.1", port: STATS_PORT, path: "/reset" }, (res) => { res.resume(); res.on("end", resolve); }).on("error", reject));

let healthyAt = null;
for (let i = 0; i < 600; i++) { try { const r = await request("GET", "/api/health"); if (r.status === 200) { healthyAt = performance.now(); break; } } catch { /* not up */ } await sleep(50); }
if (!healthyAt) { console.error(serverLog); throw new Error("server did not start"); }
results.boot = { msToHealthy: Math.round(healthyAt - tSpawn) };
// first request that needs the DB (cold)
const tok = (u) => jwt.sign({ id: String(u._id) }, JWT_SECRET, { expiresIn: "1d" });
const T = { admin: tok(admin), waiter: tok(waiter), chef: tok(chef), cust: tok(customers[0]) };
const cold = await request("GET", "/api/admin/dashboard", { token: T.admin });
results.boot.firstDashboardMs = +cold.ms.toFixed(1);
await sleep(8000); // let startup work (OCR warm-up, category setup, first ticks) settle
results.boot.memAfterSettle = (await stats()).memSamples.slice(-1)[0];
results.boot.memPeakDuringBoot = (await stats()).memSamples.reduce((m, s) => Math.max(m, s.rss), 0);

// ── 4. Sockets ──────────────────────────────────────────────────────────────
const events = [];
const mkSock = (name, auth) => new Promise((resolve) => {
  const s = ioc(`http://127.0.0.1:${PORT}`, { auth, transports: ["websocket"], reconnection: true });
  s.onAny((ev, ...args) => { const j = JSON.stringify(args); events.push({ sock: name, ev, t: performance.now(), bytes: j.length, orderId: args[0]?.order?._id || args[0]?._id || args[0]?.kotJob?.order || args[0]?.order || null, raw: name === "admin" ? null : j }); });
  s.on("connect", () => resolve(s));
  s.on("connect_error", (e) => console.error(name, "connect_error", e.message));
});
const sAdmin = await mkSock("admin", { token: T.admin });
const sWaiter = await mkSock("waiter", { token: T.waiter });
const sChef = await mkSock("chef", { token: T.chef });
const guests = [];
for (let i = 0; i < 20; i++) guests.push(await mkSock(`guest${i}`, {}));
await sleep(300);

// ── 5. Read endpoints ───────────────────────────────────────────────────────
const since = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
const READS = [
  ["admin dashboard", "GET", "/api/admin/dashboard", T.admin],
  ["admin sidebar counts", "GET", "/api/admin/dashboard/counts", T.admin], // 404 before Phase 1
  ["admin orders live", "GET", `/api/admin/orders?scope=live&since=${encodeURIComponent(since)}&limit=3000`, T.admin],
  ["admin orders all p1+summary", "GET", "/api/admin/orders?page=1&limit=20&summary=1&status=All&type=All&paymentStatus=All", T.admin],
  ["admin orders search", "GET", "/api/admin/orders?page=1&limit=20&search=Cust%2012", T.admin],
  ["waiter orders (limit 100)", "GET", "/api/admin/orders?limit=100", T.waiter],
  ["kitchen orders", "GET", "/api/kitchen/orders", T.chef],
  ["menu (customer)", "GET", "/api/menu", null],
  ["restaurant profile", "GET", "/api/admin/restaurant/profile", null],
  ["customer my orders", "GET", "/api/orders/my", T.cust],
  ["cart quote", "POST", "/api/orders/quote", T.cust, { items: [{ menuItemId: String(menu[1]._id), qty: 2 }, { menuItemId: String(menu[5]._id), qty: 1 }], orderType: "TAKEAWAY" }],
];
const roundTrips = (cmds) => { // sequential DB "waves": a command that starts after every earlier one ended
  const s = [...cmds].sort((a, b) => a.start - b.start); let waves = 0, frontier = -Infinity;
  for (const c of s) { if (c.start >= frontier) { waves++; } frontier = Math.max(frontier, c.end); }
  return waves;
};
results.reads = {};
for (const [name, method, p, token, body] of READS) {
  const ms = []; let last, dbMs = [], cmdCount = 0, waves = 0, cmdNames = {};
  for (let i = 0; i < 40; i++) {
    await resetStats();
    last = await request(method, p, { token, body });
    const st = await stats();
    ms.push(last.ms); dbMs.push(st.commands.reduce((a, c) => a + c.ms, 0));
    if (i === 39) { cmdCount = st.commands.length; waves = roundTrips(st.commands); for (const c of st.commands) cmdNames[`${c.name}:${c.coll}`] = (cmdNames[`${c.name}:${c.coll}`] || 0) + 1; }
  }
  results.reads[name] = { status: last.status, latency: summary(ms.slice(5)), dbTimeSum: summary(dbMs.slice(5)), wireBytes: last.wireBytes, rawBytes: last.rawBytes, gzip: last.headers["content-encoding"] || "none", cacheControl: last.headers["cache-control"] || null, etag: !!last.headers.etag, dbCommands: cmdCount, sequentialRoundTrips: waves, commandMix: cmdNames };
  console.log(name, results.reads[name].latency, `${last.rawBytes}B→${last.wireBytes}B`, `cmds=${cmdCount} waves=${waves}`);
}

// ── 6. Order lifecycle + socket latency ─────────────────────────────────────
const waitFor = async (pred, timeout = 20000) => { const t0 = performance.now(); while (performance.now() - t0 < timeout) { const e = events.find(pred); if (e) return e; await sleep(2); } return null; };
const life = { dupMs: [], dupShape: null, place: [], placeDb: [], placeWaves: [], confirm: [], confirmDb: [], confirmWaves: [], ready: [], readyWaves: [], deliver: [], complete: [], ev: {} };
const evLat = (k, v) => { (life.ev[k] ||= []).push(v); };
const N = 30;
for (let i = 0; i < N; i++) {
  events.length = 0;
  const tableNo = 1 + (i % 25);
  // A. customer places a dine-in order
  await resetStats();
  const t0 = performance.now();
  const placeBody = {
    items: [{ menuItemId: String(menu[i % 100]._id), qty: 1 }, { menuItemId: String(menu[(i + 3) % 100]._id), qty: 2 }, { menuItemId: String(menu[(i + 9) % 100]._id), qty: 1 }],
    customerName: customers[0].name, customerPhone: customers[0].phone, orderType: "DINE_IN", tableNo, tableToken: `qr${tableNo}`, location: { latitude: LAT, longitude: LNG }, idempotencyKey: `bench-${HIST}-${i}-${Date.now()}`,
  };
  const placed = await request("POST", "/api/orders", { token: T.cust, body: placeBody });
  if (placed.status >= 300) { console.error("place failed", placed.status, placed.json); break; }
  const id = placed.json._id;
  let st = await stats();
  life.place.push(placed.ms); life.placeDb.push(st.commands.length); life.placeWaves.push(roundTrips(st.commands));
  // The duplicate-order (idempotency) lookup exactly as the server sent it.
  const dq = st.commands.find((c) => c.coll === "orders" && c.name === "find" && c.filterShape.includes("idempotencyKey"));
  if (dq) { life.dupMs.push(dq.ms); life.dupShape = dq.filterShape; }
  if (i === 1) { // replay the same submission: must return the SAME order, not a new one
    const before = await coll.countDocuments({});
    const again = await request("POST", "/api/orders", { token: T.cust, body: placeBody });
    results.replay = { status: again.status, sameOrder: again.json?._id === id, ordersCreated: (await coll.countDocuments({})) - before, ms: +again.ms.toFixed(1) };
  }
  const eA = await waitFor((e) => e.sock === "admin" && e.ev === "order:new" && String(e.orderId) === id);
  const eW = await waitFor((e) => e.sock === "waiter" && e.ev === "order:new" && String(e.orderId) === id);
  if (eA) evLat("customer→admin order:new (from request start)", eA.t - t0);
  if (eW) evLat("customer→waiter order:new (from request start)", eW.t - t0);
  if (eA) evLat("admin order:new minus HTTP response (neg = event first)", eA.t - placed.tEnd);
  // B. waiter accepts → 0-min window → PREPARING + KOT
  await resetStats();
  const t1 = performance.now();
  const conf = await request("PATCH", `/api/orders/${id}/confirm`, { token: T.waiter });
  st = await stats();
  life.confirm.push(conf.ms); life.confirmDb.push(st.commands.length); life.confirmWaves.push(roundTrips(st.commands));
  const eK = await waitFor((e) => e.sock === "chef" && e.ev === "kot:created" && e.t >= t1);
  const eKs = await waitFor((e) => e.sock === "chef" && e.ev === "order:status_changed" && String(e.orderId) === id && e.t >= t1);
  const eAs = await waitFor((e) => e.sock === "admin" && e.ev === "order:status_changed" && String(e.orderId) === id && e.t >= t1);
  if (eK) evLat("waiter accept→chef kot:created", eK.t - t1);
  if (eKs) evLat("waiter accept→chef status PREPARING", eKs.t - t1);
  if (eAs) evLat("waiter accept→admin status PREPARING", eAs.t - t1);
  // C. chef marks READY
  await resetStats();
  const t2 = performance.now();
  const rd = await request("PATCH", `/api/kitchen/orders/${id}/status`, { token: T.chef, body: { status: "READY" } });
  st = await stats(); life.ready.push(rd.ms); life.readyWaves.push(roundTrips(st.commands));
  const eR1 = await waitFor((e) => e.sock === "admin" && e.ev === "order:status_changed" && String(e.orderId) === id && e.t >= t2);
  const eR2 = await waitFor((e) => e.sock === "waiter" && e.ev === "order:status_changed" && String(e.orderId) === id && e.t >= t2);
  if (eR1) evLat("chef READY→admin", eR1.t - t2);
  if (eR2) evLat("chef READY→waiter", eR2.t - t2);
  // D. waiter serves
  const t3 = performance.now();
  const dl = await request("PUT", `/api/admin/orders/${id}/status`, { token: T.waiter, body: { status: "DELIVERED" } });
  life.deliver.push(dl.ms);
  const eD = await waitFor((e) => e.sock === "admin" && e.ev === "order:status_changed" && String(e.orderId) === id && e.t >= t3);
  if (eD) evLat("waiter DELIVERED→admin", eD.t - t3);
  if (i === 0) {
    results.lifecycleStatusCodes = { place: placed.status, confirm: conf.status, ready: rd.status, deliver: dl.status };
    // what a browsing guest (no login) received during one whole lifecycle
    const g = events.filter((e) => e.sock === "guest0");
    results.guestSocketExposure = { events: g.map((e) => e.ev), bytes: g.reduce((a, e) => a + e.bytes, 0), containsGuestPhone: g.some((e) => e.raw && e.raw.includes(customers[0].phone)), containsStatusHistory: g.some((e) => e.raw && e.raw.includes("statusHistory")) };
    const c = events.filter((e) => e.sock === "chef");
    results.chefSocketExposure = { events: c.map((e) => e.ev), containsGuestPhone: c.some((e) => e.raw && e.raw.includes(customers[0].phone)), containsGuestName: c.some((e) => e.raw && e.raw.includes(customers[0].name)), containsTotal: c.some((e) => e.raw && /"total":/.test(e.raw)) };
    results.guestSocketExposure.containsGuestName = g.some((e) => e.raw && e.raw.includes(customers[0].name));
    results.eventsPerLifecycle = events.reduce((m, e) => { m[e.sock.startsWith("guest") ? "each guest" : e.sock] ??= { events: 0, bytes: 0 }; if (!e.sock.startsWith("guest") || e.sock === "guest0") { const k = e.sock.startsWith("guest") ? "each guest" : e.sock; m[k].events++; m[k].bytes += e.bytes; } return m; }, {});
    console.log("status codes", results.lifecycleStatusCodes, "guest exposure", results.guestSocketExposure);
  }
  await sleep(50);
}
// chef payload check (separate socket data kept above)
results.lifecycle = {
  duplicateOrderQuery: { serverFilterShape: life.dupShape, ms: summary(life.dupMs.slice(2)) },
  http: { placeOrder: summary(life.place.slice(2)), acceptAndSendToKitchen: summary(life.confirm.slice(2)), chefReady: summary(life.ready.slice(2)), waiterServed: summary(life.deliver.slice(2)) },
  dbCommands: { placeOrder: pct(life.placeDb, 50), acceptAndSendToKitchen: pct(life.confirmDb, 50) },
  sequentialRoundTrips: { placeOrder: pct(life.placeWaves, 50), acceptAndSendToKitchen: pct(life.confirmWaves, 50), chefReady: pct(life.readyWaves, 50) },
  socketEventLatency: Object.fromEntries(Object.entries(life.ev).map(([k, v]) => [k, summary(v.slice(2))])),
};
console.log(JSON.stringify(results.lifecycle, null, 1));

// ── 7. Dashboard cost per order event (what AdminLayout does) ───────────────
{
  const ms = []; for (let i = 0; i < 20; i++) ms.push((await request("GET", "/api/admin/dashboard", { token: T.admin })).ms);
  results.dashboardRefetchPerEvent = summary(ms.slice(2));
  // What the admin sidebar calls after an order event once Phase 1 is in (404 before).
  const cms = []; let cst = null;
  for (let i = 0; i < 20; i++) { const r = await request("GET", "/api/admin/dashboard/counts", { token: T.admin }); cst = r.status; cms.push(r.ms); }
  results.sidebarCountsRefetchPerEvent = cst === 200 ? summary(cms.slice(2)) : { status: cst, note: "endpoint not present" };
}

// ── 8. Burst: 20 customers order at once (lunch rush), event loop + latency ─
{
  await resetStats();
  const t0 = performance.now(); events.length = 0;
  const reqs = Array.from({ length: 20 }, (_, i) => request("POST", "/api/orders", { token: tok(customers[100 + i]), body: {
    items: [{ menuItemId: String(menu[i]._id), qty: 1 }, { menuItemId: String(menu[i + 20]._id), qty: 1 }], orderType: "TAKEAWAY", idempotencyKey: `burst-${HIST}-${i}-${Date.now()}`,
  } }));
  const rs = await Promise.all(reqs);
  await sleep(1500);
  const st = await stats();
  const adminNew = events.filter((e) => e.sock === "admin" && e.ev === "order:new");
  results.burst20 = { statuses: rs.map((r) => r.status).reduce((m, s) => ((m[s] = (m[s] || 0) + 1), m), {}), http: summary(rs.map((r) => r.ms)), adminReceived: adminNew.length, adminLastEventMs: adminNew.length ? +(Math.max(...adminNew.map((e) => e.t)) - t0).toFixed(1) : null, eventLoop: st.eventLoop, cpu: st.cpu };
  console.log("burst", results.burst20);
}

// ── 9. Reconnect: events while the admin socket is down are not replayed ────
{
  sAdmin.io.engine.close(); // simulate a network drop
  const placed = await request("POST", "/api/orders", { token: T.cust, body: { items: [{ menuItemId: String(menu[2]._id), qty: 1 }], orderType: "TAKEAWAY", idempotencyKey: `rc-${Date.now()}` } });
  await sleep(4000);
  const got = events.some((e) => e.sock === "admin" && String(e.orderId) === placed.json?._id);
  results.reconnect = { orderPlacedWhileDisconnected: placed.status, adminReceivedMissedEventAfterReconnect: got, adminReconnected: sAdmin.connected, note: "apps recover by refetching on 'connect' (useLiveOrders / kitchen backfill), not by replay" };
  console.log("reconnect", results.reconnect);
}

// ── 10. Idle event-loop / CPU with background ticks running ─────────────────
await resetStats(); await sleep(15000);
{ const st = await stats(); results.idle15s = { eventLoop: st.eventLoop, cpu: st.cpu, dbCommands: st.commands.length, commandMix: st.commands.reduce((m, c) => ((m[`${c.name}:${c.coll}`] = (m[`${c.name}:${c.coll}`] || 0) + 1), m), {}), mem: st.mem }; console.log("idle", results.idle15s); }

// ── 11. Query plans ─────────────────────────────────────────────────────────
const O = conn.collection("orders");
const plan = async (name, cursorOrAgg) => {
  const ex = await cursorOrAgg;
  const s = ex.executionStats || ex.stages?.[0]?.$cursor?.executionStats || ex.shards || {};
  const qp = ex.queryPlanner || ex.stages?.[0]?.$cursor?.queryPlanner || {};
  const stagesOf = (p) => (p ? [p.stage, ...(p.inputStage ? stagesOf(p.inputStage) : []), ...(p.inputStages || []).flatMap(stagesOf)] : []);
  const wp = qp.winningPlan?.queryPlan || qp.winningPlan;
  return { name, stages: stagesOf(wp).join(" > "), indexes: JSON.stringify(wp).match(/"indexName":"[^"]+"/g)?.map((x) => x.slice(13, -1)) || [], nReturned: s.nReturned, totalKeysExamined: s.totalKeysExamined, totalDocsExamined: s.totalDocsExamined, ms: s.executionTimeMillis };
};
const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
const LIVE = ["PENDING_CONFIRMATION", "CONFIRMED", "PREPARING", "READY", "DELIVERED"];
results.plans = [];
const addPlan = async (n, p) => { try { results.plans.push(await plan(n, p)); } catch (e) { results.plans.push({ name: n, error: e.message }); } };
// Duplicate-order lookup: both query shapes, on this dataset, for a brand-new key (the normal case).
await addPlan("duplicate-order lookup, plain equality { idempotencyKey: k }", O.find({ idempotencyKey: "never-seen-key" }).limit(1).explain("executionStats"));
await addPlan("duplicate-order lookup, { $eq: k, $type: 'string' }", O.find({ idempotencyKey: { $eq: "never-seen-key", $type: "string" } }).limit(1).explain("executionStats"));
// Sidebar badge: one indexed count per live status.
for (const s of ["AWAITING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED", "PREPARING", "READY", "DELIVERED"]) {
  const ex = await conn.db.command({ explain: { count: "orders", query: { status: s } }, verbosity: "executionStats" });
  const st = ex.executionStats;
  results.plans.push({ name: `sidebar count status=${s}`, stages: JSON.stringify(ex.queryPlanner.winningPlan).match(/"stage":"[A-Z_]+"/g).map((x) => x.slice(9, -1)).join(" > "), indexes: (JSON.stringify(ex.queryPlanner.winningPlan).match(/"indexName":"[^"]+"/g) || []).map((x) => x.slice(13, -1)), nReturned: st.nReturned, totalKeysExamined: st.totalKeysExamined, totalDocsExamined: st.totalDocsExamined, ms: st.executionTimeMillis });
}
await addPlan("customer my orders with {user,createdAt} index present?", O.find({ user: customers[7]._id }).sort({ createdAt: -1 }).limit(20).explain("executionStats"));
await addPlan("dashboard: all-time revenue (PAID, !CANCELLED)", O.aggregate([{ $match: { status: { $ne: "CANCELLED" }, paymentStatus: "PAID" } }, { $group: { _id: null, t: { $sum: "$total" } } }]).explain("executionStats"));
await addPlan("dashboard: ordersByStatus ($group all)", O.aggregate([{ $group: { _id: "$status", c: { $sum: 1 }, r: { $sum: "$total" } } }]).explain("executionStats"));
await addPlan("dashboard: today revenue", O.aggregate([{ $match: { status: { $ne: "CANCELLED" }, paymentStatus: "PAID", createdAt: { $gte: todayStart } } }, { $group: { _id: null, t: { $sum: "$total" } } }]).explain("executionStats"));
await addPlan("admin live scope ($or status|createdAt)", O.find({ status: { $ne: "AWAITING_PAYMENT" }, $or: [{ status: { $in: LIVE } }, { createdAt: { $gte: todayStart } }] }).sort({ createdAt: -1 }).limit(3000).explain("executionStats"));
await addPlan("admin all p1 (no filter, sort createdAt)", O.find({}).sort({ createdAt: -1 }).limit(20).explain("executionStats"));
await addPlan("admin summary (COMPLETED+PAID, no date)", O.aggregate([{ $match: { status: "COMPLETED", paymentStatus: "PAID" } }, { $group: { _id: null, c: { $sum: 1 }, a: { $sum: "$total" } } }]).explain("executionStats"));
await addPlan("admin search regex (orderId|guestName|guestPhone)", O.find({ $or: [{ orderId: /Cust 12/i }, { guestName: /Cust 12/i }, { guestPhone: /Cust 12/i }] }).sort({ createdAt: -1 }).limit(20).explain("executionStats"));
await addPlan("admin filter type+payment (DINE_IN, PENDING)", O.find({ orderType: "DINE_IN", paymentStatus: "PENDING_VERIFICATION" }).sort({ createdAt: -1 }).limit(20).explain("executionStats"));
await addPlan("customer my orders {user}", O.find({ user: customers[5]._id }).sort({ createdAt: -1 }).limit(20).explain("executionStats"));
await addPlan("kitchen board status $in", O.find({ status: { $in: ["CONFIRMED", "PREPARING", "READY"] } }).sort({ createdAt: 1 }).explain("executionStats"));
await addPlan("auto-send tick", O.find({ status: "CONFIRMED", autoPrepareAt: { $ne: null, $lte: new Date() }, sendError: { $in: ["", null] } }).limit(50).explain("executionStats"));
await addPlan("pay-first expiry tick", O.find({ status: "AWAITING_PAYMENT", paymentDeadline: { $lte: new Date() } }).limit(50).explain("executionStats"));
await addPlan("delivery tick pending", O.find({ orderType: "ONLINE", deliveryAddress: { $ne: null }, status: { $in: ["CONFIRMED", "PREPARING", "READY"] } }).explain("executionStats"));
await addPlan("insights 30d revenue by item ($unwind)", O.aggregate([{ $match: { status: { $ne: "CANCELLED" }, paymentStatus: "PAID", createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } } }, { $unwind: "$items" }, { $group: { _id: "$items.menuItem", q: { $sum: "$items.qty" } } }]).explain("executionStats"));
await addPlan("table session open by table", conn.collection("tablesessions").find({ tableNo: 3, status: "OPEN" }).explain("executionStats"));
await addPlan("duty check (AttendanceSession employee+OPEN)", conn.collection("attendancesessions").find({ employee: waiter._id, status: "OPEN" }).explain("executionStats"));
console.table(results.plans);
results.indexes = { orders: (await O.indexes()).map((i) => ({ key: i.key, ...(i.partialFilterExpression ? { partial: true } : {}), ...(i.unique ? { unique: true } : {}) })) };
results.serverLogTail = serverLog.split("\n").filter((l) => /error|warn|fail/i.test(l)).slice(-30);

fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
console.log("wrote", OUT);
for (const s of [sAdmin, sWaiter, sChef, ...guests]) s.close();
child.kill();
await conn.close(); await replSet.stop();
process.exit(0);
