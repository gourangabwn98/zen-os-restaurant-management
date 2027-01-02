// Deployment-compatibility verification — LOCAL stand-in for staging (doc 17).
// Real restaurant-server (this working tree) on a throwaway in-memory replica
// set, real socket.io-client sockets for admin / waiter / chef / customer /
// print-service (printer-device key). No real payment, no real customer, no
// Firebase, no Twilio: gateway/SMS variables are stripped, PhonePe is not
// configured, and the repo .env is never loaded (cwd = this folder).
//   node compat-verify.mjs <out.json>
import { spawn, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { generateKeyPairSync } from "node:crypto";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../../..");
const SERVER_DIR = path.join(REPO, "restaurant-server").split(path.sep).join("/");
const LOCAL_MONGOD = path.join(SERVER_DIR, "node_modules/.cache/mongodb-memory-server/mongod-x64-win32-7.0.24.exe");
if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(LOCAL_MONGOD)) { process.env.MONGOMS_SYSTEM_BINARY = LOCAL_MONGOD; process.env.MONGOMS_VERSION ||= "7.0.24"; }
const OUT = process.argv[2] || path.join(HERE, "results/compat-results.json");
const JWT_SECRET = "compat-verify-secret-0123456789abcdef";
const PORT = 5131;

const sreq = createRequire(SERVER_DIR + "/package.json");
const areq = createRequire(path.join(REPO, "admin/package.json"));
const { MongoMemoryReplSet } = sreq("mongodb-memory-server");
const mongoose = sreq("mongoose");
const jwt = sreq("jsonwebtoken");
const { io: ioc } = areq("socket.io-client");
process.env.JWT_SECRET = JWT_SECRET; delete process.env.MONGO_URI;
const { getModels } = await import(pathToFileURL(SERVER_DIR + "/config/getModels.js").href);
const { MANUAL_INDEXES } = await import(pathToFileURL(SERVER_DIR + "/config/manualIndexes.js").href);
const { createPrinterDevice } = await import(pathToFileURL(SERVER_DIR + "/services/printerDeviceService.js").href);
const { signGuestOrderToken, signPaymentReturnToken } = await import(pathToFileURL(SERVER_DIR + "/utils/guestOrderToken.js").href);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── DB + seed ───────────────────────────────────────────────────────────────
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
const uri = replSet.getUri("zen_compat");
if (!/^mongodb:\/\/127\.0\.0\.1:\d+/.test(uri)) throw new Error("refusing non-local uri");
const conn = await mongoose.createConnection(uri).asPromise();
const M = getModels(conn);
await Promise.all(Object.values(M).map((m) => m.init()));
for (const m of MANUAL_INDEXES) await conn.collection(m.collection).createIndex(m.key, m.options); // as an operator would
const LAT = 22.5726, LNG = 88.3639;
await M.RestaurantProfile.create({ restaurantName: "Compat Cafe", latitude: LAT, longitude: LNG, dineInRange: 500, timezone: "Asia/Kolkata", editWindowMinutes: 0, paymentMode: "CASH" });
const mk = (o) => M.User.create({ status: "Active", ...o });
const U = {
  admin: await mk({ name: "Admin", phone: "9400000001", role: "admin", isAdmin: true }),
  waiter: await mk({ name: "Waiter", phone: "9400000002", role: "waiter", waiterName: "Waiter" }),
  chef: await mk({ name: "Chef", phone: "9400000003", role: "chef" }),
  cust: await mk({ name: "Asha Customer", phone: "9400000004", role: "customer" }),
};
await M.AttendanceSession.create({ employee: U.waiter._id, role: "waiter", status: "OPEN", presenceStatus: "ONLINE", loginAt: new Date() });
await M.Table.insertMany([1, 2, 3].map((n) => ({ tableNo: n, seats: 4, status: "Active", qrToken: `qr${n}` })));
const menu = await M.MenuItem.insertMany([0, 1, 2].map((i) => ({ name: `Dish ${i}`, price: 100 + i, category: "Starters", tag: "Veg", isAvailable: true })));
const { plainKey: printerKey } = await createPrinterDevice({ PrinterDevice: M.PrinterDevice, name: "Kitchen KOT printer", role: "BOTH", connectionType: "LAN", lanIp: "192.168.1.50" });

// ── server ─────────────────────────────────────────────────────────────────
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const env = { ...process.env, MONGO_URI: uri, JWT_SECRET, PORT: String(PORT), NODE_ENV: "production",
  FIREBASE_PROJECT_ID: "local-compat", FIREBASE_CLIENT_EMAIL: "c@local-compat.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: privateKey };
for (const k of Object.keys(env)) if (/^(PHONEPE|TWILIO|MSG91|CLOUDINARY|DEPLOYMENT_MODE|DISABLE_BACKGROUND)/.test(k)) delete env[k];
const child = spawn(process.execPath, [SERVER_DIR + "/server.js"], { cwd: HERE, env, stdio: ["ignore", "pipe", "pipe"] });
let serverLog = ""; child.stdout.on("data", (d) => (serverLog += d)); child.stderr.on("data", (d) => (serverLog += d));
const call = (method, p, { token, body, headers = {} } = {}) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const q = http.request({ host: "127.0.0.1", port: PORT, method, path: p, headers: { ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
    let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => { let json = null; try { json = JSON.parse(s); } catch { /* text */ } resolve({ status: res.statusCode, json }); });
  });
  q.on("error", reject); if (data) q.write(data); q.end();
});
for (let i = 0; i < 400; i++) { if ((await call("GET", "/api/health").catch(() => ({})))?.status === 200) break; await sleep(50); }
const tok = (u) => jwt.sign({ id: String(u._id) }, JWT_SECRET, { expiresIn: "1h" });
const T = Object.fromEntries(Object.entries(U).map(([k, u]) => [k, tok(u)]));

const events = [];
const sock = (name, auth) => new Promise((resolve) => {
  const s = ioc(`http://127.0.0.1:${PORT}`, { auth, transports: ["websocket"], reconnectionDelay: 200, reconnectionDelayMax: 400 });
  s.onAny((ev, ...args) => events.push({ sock: name, ev, raw: JSON.stringify(args), args }));
  s.once("connect", () => resolve(s));
  s.on("connect_error", (e) => events.push({ sock: name, ev: "connect_error", raw: e.message }));
});
const waitEv = async (pred, ms = 4000) => { for (let i = 0; i < ms / 20; i++) { const e = events.find(pred); if (e) return e; await sleep(20); } return null; };
const S = { admin: await sock("admin", { token: T.admin }), waiter: await sock("waiter", { token: T.waiter }), chef: await sock("chef", { token: T.chef }), cust: await sock("customer", { token: T.cust }), printer: await sock("printer", { printerKey }) };
await sleep(300);

const checks = [];
const check = (area, name, pass, detail, { known = false } = {}) => checks.push({ area, check: name, result: pass ? "PASS" : known ? "KNOWN" : "FAIL", detail });

// ── Firebase auth (can't run locally: code-path evidence) ───────────────────
const changed = execFileSync("git", ["-C", REPO, "diff", "--name-only"]).toString().trim().split("\n").concat(execFileSync("git", ["-C", REPO, "ls-files", "--others", "--exclude-standard"]).toString().trim().split("\n"));
const authFiles = changed.filter((f) => /authController|authRoutes|firebase|useAuth|AuthContext|AppState|middleware\/authMiddleware|localAuth/i.test(f));
check("auth", "Firebase/OTP login code untouched (authController, authRoutes, firebase*, auth contexts, authMiddleware)", authFiles.length === 0, authFiles);
check("auth", "JWT-authenticated REST still works for every role (GET /admin/orders as admin & waiter, /kitchen/orders as chef, /orders/my as customer)",
  [(await call("GET", "/api/admin/orders?limit=5", { token: T.admin })).status, (await call("GET", "/api/admin/orders?limit=5", { token: T.waiter })).status, (await call("GET", "/api/kitchen/orders", { token: T.chef })).status, (await call("GET", "/api/orders/my", { token: T.cust })).status].every((s) => s === 200));

// ── Customer places an order; history; tracking room ───────────────────────
const placed = await call("POST", "/api/orders", { token: T.cust, body: { items: [{ menuItemId: String(menu[0]._id), qty: 2 }], customerName: U.cust.name, customerPhone: U.cust.phone, orderType: "DINE_IN", tableNo: 1, tableToken: "qr1", location: { latitude: LAT, longitude: LNG }, idempotencyKey: `compat-${Date.now()}` } });
const oid = placed.json?._id;
S.cust.emit("join-order", { orderId: oid });
check("customer", "customer places a dine-in order (201)", placed.status === 201, placed.status);
const hist = await call("GET", "/api/orders/my", { token: T.cust });
check("customer", "order history (GET /orders/my) lists the new order", hist.status === 200 && (hist.json || []).some((o) => o._id === oid), hist.status);
const myPlan = await conn.collection("orders").find({ user: U.cust._id }).sort({ createdAt: -1 }).limit(20).explain("executionStats");
check("customer", "order history query uses user_1_createdAt_-1 once built", JSON.stringify(myPlan.queryPlanner.winningPlan).includes("user_1_createdAt_-1"));
check("customer", "owner can read its order (200)", (await call("GET", `/api/orders/${oid}`, { token: T.cust })).status === 200);

// ── Admin + waiter notified; waiter accepts → kitchen + printer ────────────
check("admin", "admin socket gets order:new (+ legacy order-approval-request for old builds)", !!(await waitEv((e) => e.sock === "admin" && e.ev === "order:new")) && !!(await waitEv((e) => e.sock === "admin" && e.ev === "order-approval-request")));
check("waiter", "waiter socket gets order:new", !!(await waitEv((e) => e.sock === "waiter" && e.ev === "order:new")));
const acc = await call("PATCH", `/api/orders/${oid}/confirm`, { token: T.waiter });
check("waiter", "waiter accepts (200) → PREPARING (0-min window)", acc.status === 200 && (acc.json?.order?.status || acc.json?.status) === "PREPARING", acc.json?.order?.status || acc.json?.status);
check("customer", "customer order room gets order:confirmed / order:status_changed", !!(await waitEv((e) => e.sock === "customer" && ["order:confirmed", "order:status_changed"].includes(e.ev))));
const kot = await waitEv((e) => e.sock === "printer" && e.ev === "kot:created");
check("printer", "print-service socket gets kot:created with a jobId and the items", !!kot && !!kot.args[0]?.jobId && (kot.args[0]?.items || []).length > 0, kot?.args[0]?.jobId);
check("chef", "chef socket gets kot:created + order:status_changed (kitchen-safe: no customer phone)", !!(await waitEv((e) => e.sock === "chef" && e.ev === "kot:created")) && !!(await waitEv((e) => e.sock === "chef" && e.ev === "order:status_changed")) && !events.some((e) => e.sock === "chef" && e.raw.includes(U.cust.phone)));
check("admin", "admin gets kot:created (+ legacy kot-print)", !!(await waitEv((e) => e.sock === "admin" && e.ev === "kot:created")) && !!(await waitEv((e) => e.sock === "admin" && e.ev === "kot-print")));
const kb = await call("GET", "/api/kitchen/orders", { token: T.chef });
check("chef", "kitchen board lists the order as PREPARING", kb.status === 200 && (kb.json?.orders || []).some((o) => String(o._id) === oid && o.status === "PREPARING"));

// ── Printer protocol: get-queue, report-job-status ─────────────────────────
const queue = await new Promise((r) => S.printer.emit("get-queue", {}, r));
const jobId = kot?.args[0]?.jobId;
check("printer", "get-queue lists the pending KOT", (queue?.jobs || []).some((j) => j.jobId === jobId), (queue?.jobs || []).length);
S.printer.emit("report-job-status", { jobId, jobType: "KOT", status: "PRINTING" });
S.printer.emit("report-job-status", { jobId, jobType: "KOT", status: "PRINTED" });
const printed = await waitEv((e) => e.sock === "admin" && e.ev === "kot:status_changed" && e.args[0]?.status === "PRINTED");
check("printer", "PRINTED reported → staff get kot:status_changed PRINTED", !!printed);
await sleep(200);
const queue2 = await new Promise((r) => S.printer.emit("get-queue", {}, r));
check("printer", "a printed job leaves the queue (no reprint on reconnect)", !(queue2?.jobs || []).some((j) => j.jobId === jobId));

// ── Chef READY, waiter SERVED, admin management ────────────────────────────
check("chef", "chef marks READY (200)", (await call("PATCH", `/api/kitchen/orders/${oid}/status`, { token: T.chef, body: { status: "READY" } })).status === 200);
check("waiter", "waiter sees READY live", !!(await waitEv((e) => e.sock === "waiter" && e.ev === "order:status_changed" && e.args[0]?.order?.status === "READY")));
check("waiter", "waiter marks SERVED (200)", (await call("PUT", `/api/admin/orders/${oid}/status`, { token: T.waiter, body: { status: "DELIVERED" } })).status === 200);
const live = await call("GET", `/api/admin/orders?scope=live&since=${encodeURIComponent(new Date(Date.now() - 864e5).toISOString())}&limit=3000`, { token: T.admin });
check("admin", "admin live order list includes the order as DELIVERED", live.status === 200 && (live.json?.orders || []).some((o) => o._id === oid && o.status === "DELIVERED"));
const dash = await call("GET", "/api/admin/dashboard", { token: T.admin });
check("admin", "OLD admin builds: GET /admin/dashboard unchanged (200, same fields)", dash.status === 200 && ["totalUsers", "totalItems", "totalOrders", "totalInvoices", "totalRevenue", "todayOrders", "todayRevenue", "totalTables"].every((k) => k in (dash.json?.stats || {})) && Array.isArray(dash.json?.ordersByStatus));
const counts = await call("GET", "/api/admin/dashboard/counts", { token: T.admin });
check("admin", "NEW admin build: /dashboard/counts (200) agrees with /dashboard badge", counts.status === 200 && counts.json.activeOrders === (dash.json.ordersByStatus || []).filter((s) => !["COMPLETED", "CANCELLED"].includes(s._id)).reduce((n, s) => n + s.count, 0), { counts: counts.json?.activeOrders });
check("admin", "waiter list endpoint (GET /admin/orders?limit=100) 200", (await call("GET", "/api/admin/orders?limit=100", { token: T.waiter })).status === 200);

// ── PhonePe return (no real payment): restricted status ────────────────────
const rt = signPaymentReturnToken(oid);
const ret = await call("GET", `/api/payments/phonepe/status/${oid}`, { headers: { "x-payment-return-token": rt } });
check("payment", "return page status poll without login, with rt → 200, no customer PII", ret.status === 200 && !JSON.stringify(ret.json).includes(U.cust.phone) && !JSON.stringify(ret.json).includes(U.cust.name), ret.json && Object.keys(ret.json));
check("payment", "return page status poll as the logged-in owner (no rt) → 200 (the normal case)", (await call("GET", `/api/payments/phonepe/status/${oid}`, { token: T.cust })).status === 200);
check("payment", "initiate with PhonePe unconfigured → 503 (no gateway call attempted)", (await call("POST", "/api/payments/phonepe/initiate", { token: T.cust, body: { orderId: oid } })).status === 503);
check("payment", "old customer build without login or token → 401 (no data; shows its generic error)", (await call("GET", `/api/orders/${oid}`)).status === 401);

// ── Guest order tracking (legacy guest order + guest token) ────────────────
const guestOrder = await M.Order.create({ user: null, isGuest: true, items: [{ menuItem: menu[1]._id, name: "Dish 1", price: 101, qty: 1 }], subtotal: 101, tax: 0, total: 101, source: "CUSTOMER", status: "PENDING_CONFIRMATION", orderType: "TAKEAWAY", paymentMethod: "Cash", paymentStatus: "PENDING_VERIFICATION", billStatus: "OPEN", guestName: "Walk-in", guestPhone: "9400000099" });
const gTok = signGuestOrderToken(guestOrder._id);
const guestSock = await sock("guest", {});
guestSock.emit("join-order", { orderId: String(guestOrder._id), guestOrderToken: gTok });
await sleep(200);
check("guest", "guest with its order token can read its order (200)", (await call("GET", `/api/orders/${guestOrder._id}`, { headers: { "x-guest-order-token": gTok } })).status === 200);
await call("PATCH", `/api/orders/${guestOrder._id}/confirm`, { token: T.waiter });
check("guest", "guest tracking room gets the live update", !!(await waitEv((e) => e.sock === "guest" && ["order:confirmed", "order:status_changed"].includes(e.ev) && e.raw.includes(String(guestOrder._id)))));
check("guest", "guest socket receives nothing about the OTHER customer's order", !events.some((e) => e.sock === "guest" && (e.raw.includes(oid) || e.raw.includes(U.cust.phone))));

// ── Socket.IO reconnection ─────────────────────────────────────────────────
S.admin.io.engine.close(); S.cust.io.engine.close();
const missed = await call("POST", "/api/orders", { token: T.cust, body: { items: [{ menuItemId: String(menu[2]._id), qty: 1 }], orderType: "TAKEAWAY", idempotencyKey: `compat-missed-${Date.now()}` } });
for (let i = 0; i < 60 && !(S.admin.connected && S.cust.connected); i++) await sleep(100);
check("sockets", "admin and customer sockets reconnect by themselves", S.admin.connected && S.cust.connected);
const after = await call("GET", `/api/admin/orders?scope=live&since=${encodeURIComponent(new Date(Date.now() - 864e5).toISOString())}&limit=3000`, { token: T.admin });
check("sockets", "admin catch-up refetch after reconnect contains the order placed while disconnected", (after.json?.orders || []).some((o) => o._id === missed.json?._id));
const n0 = events.length;
await call("PATCH", `/api/orders/${missed.json?._id}/confirm`, { token: T.waiter });
await sleep(600);
const custGot = events.slice(n0).some((e) => e.sock === "customer" && e.raw.includes(missed.json?._id || "none"));
check("sockets", "customer order room after a reconnect (no re-join yet — Phase 2 item R2)", custGot, "customer app emits join-order only once; page also polls every 15 s", { known: true });

const out = { ranAt: new Date().toISOString(), checks, summary: { pass: checks.filter((c) => c.result === "PASS").length, fail: checks.filter((c) => c.result === "FAIL").length, known: checks.filter((c) => c.result === "KNOWN").length }, serverErrors: serverLog.split("\n").filter((l) => /error|fail/i.test(l) && !/Socket connected|disconnected/.test(l)).slice(-20) };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.table(checks.map((c) => ({ area: c.area, check: c.check, result: c.result })));
console.log(out.summary, "→", OUT);
for (const s of [...Object.values(S), guestSock]) s.close();
child.kill(); await conn.close(); await replSet.stop();
process.exit(0);
