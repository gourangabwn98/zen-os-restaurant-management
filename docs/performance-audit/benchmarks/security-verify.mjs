// Phase 1 security verification — LOCAL ONLY, synthetic data.
// Two "restaurants" = two databases on an in-memory replica set, each served by
// its own unmodified-or-patched restaurant-server process (the app is
// single-restaurant by design: one deployment = one restaurant).
// Checks what every role's socket actually RECEIVES during real order flows,
// handshake refusal of deactivated accounts, cross-customer order access and
// the /api/test-whatsapp route. Writes a PASS/FAIL table.
//   node security-verify.mjs <out.json>
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { generateKeyPairSync } from "node:crypto";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../../..");
const SERVER_DIR = (process.env.BENCH_SERVER_DIR || path.join(REPO, "restaurant-server")).split(path.sep).join("/");
const ADMIN_DIR = (process.env.BENCH_ADMIN_DIR || path.join(REPO, "admin")).split(path.sep).join("/");
const LOCAL_MONGOD = path.join(SERVER_DIR, "node_modules/.cache/mongodb-memory-server/mongod-x64-win32-7.0.24.exe");
if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(LOCAL_MONGOD)) { process.env.MONGOMS_SYSTEM_BINARY = LOCAL_MONGOD; process.env.MONGOMS_VERSION ||= "7.0.24"; }
const OUT = process.argv[2] || path.join(HERE, "security-results.json");
const JWT_SECRET = "local-security-verify-secret-0123456789abcdef";

const sreq = createRequire(SERVER_DIR + "/package.json");
const areq = createRequire(ADMIN_DIR + "/package.json");
const { MongoMemoryReplSet } = sreq("mongodb-memory-server");
const mongoose = sreq("mongoose");
const jwt = sreq("jsonwebtoken");
const { io: ioc } = areq("socket.io-client");
delete process.env.MONGO_URI;
process.env.JWT_SECRET = JWT_SECRET;
const { getModels } = await import(pathToFileURL(SERVER_DIR + "/config/getModels.js").href);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
const LAT = 22.5726, LNG = 88.3639;
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });

// ── Seed one restaurant ─────────────────────────────────────────────────────
const seed = async (dbName, tag) => {
  const uri = replSet.getUri(dbName);
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+/.test(uri)) throw new Error("refusing non-local uri");
  const conn = await mongoose.createConnection(uri).asPromise();
  const m = getModels(conn);
  await Promise.all(Object.values(m).map((x) => x.init()));
  await m.RestaurantProfile.create({ restaurantName: `Cafe ${tag}`, latitude: LAT, longitude: LNG, dineInRange: 500, timezone: "Asia/Kolkata", editWindowMinutes: 0, paymentMode: "CASH" });
  const p = (n) => `9${tag === "A" ? "1" : "2"}${String(n).padStart(8, "0")}`;
  const mk = (o) => m.User.create({ status: "Active", ...o });
  const u = {
    admin: await mk({ name: `Admin ${tag}`, phone: p(1), role: "admin", isAdmin: true }),
    waiter: await mk({ name: `Waiter ${tag}`, phone: p(2), role: "waiter", waiterName: `Waiter ${tag}` }),
    chef: await mk({ name: `Chef ${tag}`, phone: p(3), role: "chef" }),
    custA: await mk({ name: `Priya ${tag} Secretname`, phone: p(4), role: "customer" }),
    custB: await mk({ name: `Other ${tag}`, phone: p(5), role: "customer" }),
    waiterInactive: await mk({ name: `Old waiter ${tag}`, phone: p(6), role: "waiter", status: "Inactive" }),
    custInactive: await mk({ name: `Blocked ${tag}`, phone: p(7), role: "customer", status: "Inactive" }),
    waiterToDeactivate: await mk({ name: `Leaving waiter ${tag}`, phone: p(8), role: "waiter", waiterName: "Leaving" }),
  };
  for (const w of [u.waiter, u.waiterToDeactivate]) await m.AttendanceSession.create({ employee: w._id, role: "waiter", status: "OPEN", presenceStatus: "ONLINE", loginAt: new Date() });
  await m.Table.insertMany(Array.from({ length: 5 }, (_, i) => ({ tableNo: i + 1, seats: 4, status: "Active", qrToken: `qr${tag}${i + 1}` })));
  const menu = await m.MenuItem.insertMany(Array.from({ length: 5 }, (_, i) => ({ name: `Dish ${tag}${i}`, price: 100 + i, category: "Starters", tag: "Veg", isAvailable: true })));
  return { uri, conn, m, u, menu, tag };
};

const start = async (r, port) => {
  const env = { ...process.env, MONGO_URI: r.uri, JWT_SECRET, PORT: String(port), NODE_ENV: "production",
    FIREBASE_PROJECT_ID: "local-verify", FIREBASE_CLIENT_EMAIL: "v@local-verify.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: privateKey, DISABLE_BACKGROUND_JOBS: "true" };
  for (const k of Object.keys(env)) if (/^(PHONEPE|TWILIO|MSG91|CLOUDINARY|DEPLOYMENT_MODE)/.test(k)) delete env[k]; // no real sends possible
  const child = spawn(process.execPath, [SERVER_DIR + "/server.js"], { cwd: HERE, env, stdio: ["ignore", "pipe", "pipe"] });
  let log = ""; child.stdout.on("data", (d) => (log += d)); child.stderr.on("data", (d) => (log += d));
  r.port = port; r.child = child; r.log = () => log;
  for (let i = 0; i < 400; i++) { try { if ((await req(r, "GET", "/api/health")).status === 200) return; } catch { /* booting */ } await sleep(50); }
  throw new Error(`server ${r.tag} did not start\n${log}`);
};
const req = (r, method, p, { token, body } = {}) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const q = http.request({ host: "127.0.0.1", port: r.port, method, path: p, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
    let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => { let json = null; try { json = JSON.parse(s); } catch { /* text */ } resolve({ status: res.statusCode, json }); });
  });
  q.on("error", reject); if (data) q.write(data); q.end();
});
const reqH = (r, method, p, headers) => new Promise((resolve, reject) => {
  const q = http.request({ host: "127.0.0.1", port: r.port, method, path: p, headers }, (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => { let json = null; try { json = JSON.parse(s); } catch { /* text */ } resolve({ status: res.statusCode, json }); }); });
  q.on("error", reject); q.end();
});
const tok = (u) => jwt.sign({ id: String(u._id) }, JWT_SECRET, { expiresIn: "1h" });

// ── Sockets that record every event they receive ───────────────────────────
const received = [];
const connect = (r, name, auth) => new Promise((resolve) => {
  const s = ioc(`http://127.0.0.1:${r.port}`, { auth, transports: ["websocket"], reconnection: false, timeout: 4000 });
  const rec = { name, restaurant: r.tag, socket: s, connected: false, error: null, disconnectedByServer: false };
  s.onAny((ev, ...args) => received.push({ sock: name, restaurant: r.tag, ev, raw: JSON.stringify(args) }));
  s.on("connect", () => { rec.connected = true; resolve(rec); });
  s.on("connect_error", (e) => { rec.error = e.message; resolve(rec); });
  s.on("disconnect", (reason) => { if (reason === "io server disconnect") rec.disconnectedByServer = true; });
});

const A = await seed("zen_sec_restaurant_a", "A");
const B = await seed("zen_sec_restaurant_b", "B");
await start(A, 5111); await start(B, 5112);

const S = {
  guestA: await connect(A, "A:guest", {}),
  custA: await connect(A, "A:customer-owner", { token: tok(A.u.custA) }),
  custB: await connect(A, "A:other-customer", { token: tok(A.u.custB) }),
  adminA: await connect(A, "A:admin", { token: tok(A.u.admin) }),
  waiterA: await connect(A, "A:waiter", { token: tok(A.u.waiter) }),
  chefA: await connect(A, "A:chef", { token: tok(A.u.chef) }),
  leavingA: await connect(A, "A:waiter-to-deactivate", { token: tok(A.u.waiterToDeactivate) }),
  inactiveWaiterA: await connect(A, "A:inactive-waiter", { token: tok(A.u.waiterInactive) }),
  inactiveCustA: await connect(A, "A:inactive-customer", { token: tok(A.u.custInactive) }),
  badTokenA: await connect(A, "A:forged-token", { token: jwt.sign({ id: String(A.u.admin._id) }, "wrong-secret") }),
  adminB: await connect(B, "B:admin", { token: tok(B.u.admin) }),
  waiterB: await connect(B, "B:waiter", { token: tok(B.u.waiter) }),
  chefB: await connect(B, "B:chef", { token: tok(B.u.chef) }),
  guestB: await connect(B, "B:guest", {}),
};
await sleep(300);

// ── Order flows in restaurant A ─────────────────────────────────────────────
const PHONE = A.u.custA.phone, NAME = A.u.custA.name;
const place = (extra = {}) => req(A, "POST", "/api/orders", { token: tok(A.u.custA), body: {
  items: [{ menuItemId: String(A.menu[0]._id), qty: 1 }], customerName: NAME, customerPhone: PHONE,
  orderType: "DINE_IN", tableNo: 1, tableToken: "qrA1", location: { latitude: LAT, longitude: LNG }, idempotencyKey: `sec-${Date.now()}-${Math.random()}`, ...extra } });
const o1 = await place();
const id1 = o1.json?._id;
S.custA.socket.emit("join-order", { orderId: id1 });                          // the owner (legit)
S.custB.socket.emit("join-order", { orderId: id1 });                          // another customer
S.guestA.socket.emit("join-order", { orderId: id1 });                         // guest, no token
S.guestA.socket.emit("join-order", { orderId: id1, guestOrderToken: "forged.token.value" });
S.chefA.socket.emit("join-order", { orderId: id1 });                          // chef trying the order room
await sleep(300);
const flow = {
  place: o1.status,
  accept: (await req(A, "PATCH", `/api/orders/${id1}/confirm`, { token: tok(A.u.waiter) })).status,
  ready: (await req(A, "PATCH", `/api/kitchen/orders/${id1}/status`, { token: tok(A.u.chef), body: { status: "READY" } })).status,
  served: (await req(A, "PUT", `/api/admin/orders/${id1}/status`, { token: tok(A.u.waiter), body: { status: "DELIVERED" } })).status,
};
const o2 = await place({ tableNo: 2, tableToken: "qrA2" });
flow.place2 = o2.status;
S.custA.socket.emit("join-order", { orderId: o2.json?._id }); // owner tracks its 2nd order too, like the app
await sleep(200);
flow.cancel2 = (await req(A, "DELETE", `/api/orders/${o2.json?._id}`, { token: tok(A.u.custA), body: { reason: "changed mind" } })).status;
await sleep(500);

// ── REST access checks ──────────────────────────────────────────────────────
const rest = {
  otherCustomerGetsOrder: (await req(A, "GET", `/api/orders/${id1}`, { token: tok(A.u.custB) })).status,
  guestGetsOrder: (await req(A, "GET", `/api/orders/${id1}`)).status,
  ownerGetsOrder: (await req(A, "GET", `/api/orders/${id1}`, { token: tok(A.u.custA) })).status,
  restaurantBAdminGetsAOrder: (await req(B, "GET", `/api/orders/${id1}`, { token: tok(B.u.admin) })).status,
  inactiveCustomerRest: (await req(A, "GET", "/api/orders/my", { token: tok(A.u.custInactive) })).status,
};
{ // hardening §1/§2 over real HTTP
  const hasPII = (j) => JSON.stringify(j ?? {}).includes(PHONE) || JSON.stringify(j ?? {}).includes(NAME);
  const g = await req(A, "GET", `/api/orders/${id1}`); rest.guestOrderBodyHasPII = hasPII(g.json);
  const { signPaymentReturnToken } = await import(pathToFileURL(SERVER_DIR + "/utils/guestOrderToken.js").href);
  const hdr = (h) => ({ headers: h });
  const st = (headers, oid = id1) => reqH(A, "GET", `/api/payments/phonepe/status/${oid}`, headers);
  rest.statusNoToken = (await st({})).status;
  const ok = await st({ "x-payment-return-token": signPaymentReturnToken(id1) });
  rest.statusWithReturnToken = ok.status; rest.statusBodyHasPII = hasPII(ok.json);
  rest.statusKeysOk = ok.json && Object.keys(ok.json).every((k) => ["status","paymentStatus","paymentMethod","paymentState","displayState","canRetry","orderNumber","total","paymentDeadline","paymentReference"].includes(k));
  rest.statusOtherOrderToken = (await st({ "x-payment-return-token": signPaymentReturnToken(o2.json?._id) })).status;
  const t = signPaymentReturnToken(id1); rest.statusTamperedToken = (await st({ "x-payment-return-token": t.slice(0, -3) + "zzz" })).status;
  rest.orderWithReturnToken = (await reqH(A, "GET", `/api/orders/${id1}`, { "x-payment-return-token": t })).status;
  void hdr;
  const key = `sec-steal-${Date.now()}`;
  const mine = await place({ tableNo: 3, tableToken: "qrA3", idempotencyKey: key });
  const theirs = await req(A, "POST", "/api/orders", { token: tok(A.u.custB), body: { items: [{ menuItemId: String(A.menu[0]._id), qty: 1 }], orderType: "TAKEAWAY", idempotencyKey: key } });
  rest.foreignReplay = { status: theirs.status, hasPII: hasPII(theirs.json), hasOrderId: JSON.stringify(theirs.json ?? {}).includes(mine.json?._id), ordersWithKey: await A.m.Order.countDocuments({ idempotencyKey: key }) };
  const again = await place({ tableNo: 3, tableToken: "qrA3", idempotencyKey: key });
  rest.ownerReplay = { status: again.status, same: again.json?._id === mine.json?._id };
  // Browser CORS preflight for the return page's header (the customer app is on another origin).
  const pre = await new Promise((resolve, reject) => { const q = http.request({ host: "127.0.0.1", port: A.port, method: "OPTIONS", path: `/api/payments/phonepe/status/${id1}`, headers: { origin: "https://customer.example", "access-control-request-method": "GET", "access-control-request-headers": "x-payment-return-token,authorization" } }, (res) => { res.resume(); resolve({ status: res.statusCode, allow: String(res.headers["access-control-allow-headers"] || "") }); }); q.on("error", reject); q.end(); });
  rest.corsPreflight = pre;
}

// ── Deactivate a connected waiter through the real admin API ───────────────
const deact = await req(A, "PATCH", `/api/admin/employees/${A.u.waiterToDeactivate._id}/status`, { token: tok(A.u.admin), body: { status: "Inactive" } });
await sleep(500);
const reconnectAfterDeactivation = await connect(A, "A:deactivated-reconnect", { token: tok(A.u.waiterToDeactivate) });

// ── /api/test-whatsapp ──────────────────────────────────────────────────────
const wa = { noToken: (await req(A, "GET", "/api/test-whatsapp/9876543210")).status,
  customer: (await req(A, "GET", "/api/test-whatsapp/9876543210", { token: tok(A.u.custA) })).status,
  waiter: (await req(A, "GET", "/api/test-whatsapp/9876543210", { token: tok(A.u.waiter) })).status,
  chef: (await req(A, "GET", "/api/test-whatsapp/9876543210", { token: tok(A.u.chef) })).status,
  adminInvalidPhone: (await req(A, "GET", "/api/test-whatsapp/12345", { token: tok(A.u.admin) })).status,
  adminBurst: [] };
for (let i = 0; i < 7; i++) wa.adminBurst.push((await req(A, "GET", "/api/test-whatsapp/9876543210", { token: tok(A.u.admin) })).status);

// ── Evaluate ────────────────────────────────────────────────────────────────
const of = (sock) => received.filter((e) => e.sock === sock);
const mentions = (sock, needle) => of(sock).some((e) => e.raw.includes(needle));
const mentionsOrder = (sock) => of(sock).some((e) => e.raw.includes(id1) || e.raw.includes(o2.json?._id || "none"));
const evs = (sock) => [...new Set(of(sock).map((e) => e.ev))];
const checks = [];
// knownOpen: a real finding that is OUT of Phase 1 scope — reported as OPEN, never hidden.
const check = (area, name, pass, detail, { knownOpen = false } = {}) => checks.push({ area, check: name, result: pass ? "PASS" : knownOpen ? "OPEN" : "FAIL", detail });

check("flow", "order lifecycle works (place 201, accept/ready/served 200, cancel 200)", flow.place === 201 && flow.accept === 200 && flow.ready === 200 && flow.served === 200 && flow.cancel2 === 200, flow);
check("guest", "unauthenticated guest receives NO order event", !mentionsOrder("A:guest"), evs("A:guest"));
check("guest", "guest never receives the customer's phone", !mentions("A:guest", PHONE), null);
check("guest", "guest never receives the customer's name", !mentions("A:guest", NAME), null);
check("customer", "owner still receives its own order status updates (order room)", ["order:confirmed", "order:status_changed", "order:cancelled"].every((e) => evs("A:customer-owner").includes(e)), evs("A:customer-owner"));
check("customer", "another customer receives nothing about the order", !mentionsOrder("A:other-customer"), evs("A:other-customer"));
check("customer", "another customer can't read the order over REST", [403, 404].includes(rest.otherCustomerGetsOrder), rest.otherCustomerGetsOrder);
check("customer", "guest (no token) can't read an order over REST (fixed in hardening §1; was OPEN)", [401, 403].includes(rest.guestGetsOrder) && !rest.guestOrderBodyHasPII, { status: rest.guestGetsOrder, pii: rest.guestOrderBodyHasPII });
check("payment", "payment status: no token → 401", rest.statusNoToken === 401, rest.statusNoToken);
check("payment", "payment status with this order's return token → 200, payment fields only, no PII", rest.statusWithReturnToken === 200 && !rest.statusBodyHasPII && rest.statusKeysOk, { status: rest.statusWithReturnToken, keysOk: rest.statusKeysOk });
check("payment", "return token for another order / tampered → 401", rest.statusOtherOrderToken === 401 && rest.statusTamperedToken === 401, [rest.statusOtherOrderToken, rest.statusTamperedToken]);
check("payment", "CORS preflight allows the x-payment-return-token header", rest.corsPreflight.status < 300 && /x-payment-return-token/i.test(rest.corsPreflight.allow), rest.corsPreflight);
check("payment", "return token does NOT unlock the full order (GET /orders/:id)", rest.orderWithReturnToken === 401, rest.orderWithReturnToken);
check("idempotency", "another customer replaying the owner's key → 409, no order data, no new order", rest.foreignReplay.status === 409 && !rest.foreignReplay.hasPII && !rest.foreignReplay.hasOrderId && rest.foreignReplay.ordersWithKey === 1, rest.foreignReplay);
check("idempotency", "the owner's own replay still returns the same order", rest.ownerReplay.status === 200 && rest.ownerReplay.same, rest.ownerReplay);
check("customer", "owner can read the order over REST", rest.ownerGetsOrder === 200, rest.ownerGetsOrder);
check("chef", "chef receives the kitchen feed (kot:created, order:status_changed)", ["kot:created", "order:status_changed"].every((e) => evs("A:chef").includes(e)), evs("A:chef"));
check("chef", "chef never receives the customer's phone", !mentions("A:chef", PHONE), null);
check("chef", "chef never receives the customer's name", !mentions("A:chef", NAME), null);
check("chef", "chef never receives payment status / totals", !of("A:chef").some((e) => /"paymentStatus"|"total":/.test(e.raw)), null);
check("chef", "chef can't join an order room (no order:confirmed from the room)", !evs("A:chef").includes("order:confirmed"), evs("A:chef"));
check("waiter", "waiter receives the staff feed (order:new, order:status_changed, order:cancelled)", ["order:new", "order:status_changed", "order:cancelled"].every((e) => evs("A:waiter").includes(e)), evs("A:waiter"));
check("admin", "admin receives the staff feed (order:new, order:confirmed, order:status_changed, kot:created, order:cancelled)", ["order:new", "order:confirmed", "order:status_changed", "kot:created", "order:cancelled"].every((e) => evs("A:admin").includes(e)), evs("A:admin"));
check("auth", "inactive waiter is refused at the socket handshake", !S.inactiveWaiterA.connected, S.inactiveWaiterA.error);
check("auth", "inactive customer is refused at the socket handshake", !S.inactiveCustA.connected, S.inactiveCustA.error);
check("auth", "forged/invalid JWT is refused", !S.badTokenA.connected, S.badTokenA.error);
check("auth", "inactive customer is refused over REST (unchanged behaviour)", rest.inactiveCustomerRest === 403, rest.inactiveCustomerRest);
check("auth", "deactivating a connected waiter ends its live socket", deact.status === 200 && S.leavingA.disconnectedByServer, { deactivate: deact.status, disconnectedByServer: S.leavingA.disconnectedByServer });
check("auth", "deactivated waiter can't reconnect", !reconnectAfterDeactivation.connected, reconnectAfterDeactivation.error);
check("auth", "active users connect normally", [S.adminA, S.waiterA, S.chefA, S.custA, S.adminB].every((x) => x.connected), null);
check("isolation", "restaurant B sockets (admin/waiter/chef/guest) receive nothing from restaurant A", ["B:admin", "B:waiter", "B:chef", "B:guest"].every((s) => !mentionsOrder(s) && !mentions(s, PHONE)), ["B:admin", "B:waiter", "B:chef", "B:guest"].map((s) => [s, evs(s)]));
check("isolation", "restaurant B admin can't read restaurant A's order", rest.restaurantBAdminGetsAOrder === 404, rest.restaurantBAdminGetsAOrder);
check("whatsapp", "no token → 401", wa.noToken === 401, wa.noToken);
check("whatsapp", "customer / waiter / chef → 403", [wa.customer, wa.waiter, wa.chef].every((s) => s === 403), [wa.customer, wa.waiter, wa.chef]);
check("whatsapp", "admin with invalid phone → 400", wa.adminInvalidPhone === 400, wa.adminInvalidPhone);
check("whatsapp", "admin test send works, then is rate-limited (429)", wa.adminBurst[0] === 200 && wa.adminBurst.includes(429), wa.adminBurst);

const out = { ranAt: new Date().toISOString(), flow, rest, whatsapp: wa, eventsBySocket: Object.fromEntries(Object.values(S).concat([reconnectAfterDeactivation]).map((x) => [x.name, { connected: x.connected, error: x.error, events: evs(x.name) }])), checks, summary: { pass: checks.filter((c) => c.result === "PASS").length, fail: checks.filter((c) => c.result === "FAIL").length, openOutOfScope: checks.filter((c) => c.result === "OPEN").length } };
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.table(checks.map((c) => ({ area: c.area, check: c.check, result: c.result })));
console.log(out.summary, "→", OUT);
for (const x of Object.values(S)) x.socket.close();
reconnectAfterDeactivation.socket.close();
A.child.kill(); B.child.kill();
await A.conn.close(); await B.conn.close(); await replSet.stop();
process.exit(0);
