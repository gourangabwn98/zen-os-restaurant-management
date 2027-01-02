// Session-termination handling for the Admin, Waiter and Kitchen apps — LOCAL ONLY.
//   A. Unit: each app's src/services/sessionEnd.js (identical copies) with fakes:
//      effects happen once, auth refusals are recognised, network/server
//      errors are NOT (an active session must never be logged out by them).
//   B. Integration: a real restaurant-server (in-memory replica set) and real
//      socket.io-client sockets wired EXACTLY as each app's socketService.js
//      wires them (same two listeners, same ender). A manager (Admin app), a
//      waiter (Waiter app) and a chef (Kitchen app) are deactivated through the
//      real admin API while connected → each ends its session with
//      ACCOUNT_INACTIVE and can't reconnect; the admin stays connected; a
//      server restart (network-type errors) logs nobody out and everyone
//      active reconnects.
//   node session-ended.test.mjs
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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

let passed = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok - ${name}`); }
  catch (err) { failed++; console.error(`  FAIL - ${name}\n         ${err.stack || err.message}`); }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

const APPS = { admin: ["adminToken", "adminUser"], waiter: ["waiterToken", "waiterUser"], kitchen: ["kitchenToken", "kitchenUser"] };
const cores = {};
for (const app of Object.keys(APPS)) cores[app] = await import(pathToFileURL(path.join(REPO, app, "src/services/sessionEnd.js")).href);

// A fake "browser" for one app + the ender wired like socketService.js.
const harness = (app, { onLogin = false } = {}) => {
  const storage = memStore(), session = memStore();
  for (const k of APPS[app]) storage.setItem(k, "x");
  const log = { disconnects: 0, cleared: 0, notices: [], redirects: [] };
  const endSession = cores[app].createSessionEnder({
    storage, session, authKeys: APPS[app], clearSavedData: () => { log.cleared++; },
    disconnect: () => { log.disconnects++; }, notify: (m) => log.notices.push(m),
    redirect: (p) => log.redirects.push(p), isOnLoginPage: () => onLogin, schedule: (fn) => fn(),
  });
  return { storage, session, log, endSession };
};

// ── A. unit ──────────────────────────────────────────────────────────────
const src = Object.keys(APPS).map((a) => fs.readFileSync(path.join(REPO, a, "src/services/sessionEnd.js"), "utf8"));
await test("A. admin, waiter and kitchen ship the identical sessionEnd.js", async () => { assert.equal(src[1], src[0]); assert.equal(src[2], src[0]); });

for (const app of Object.keys(APPS)) {
  const core = cores[app];
  await test(`A. ${app}: session end clears the login, clears saved data, stops the socket, notifies and redirects — once`, async () => {
    const h = harness(app);
    assert.equal(h.endSession("ACCOUNT_INACTIVE"), true);
    assert.equal(h.endSession("ACCOUNT_INACTIVE"), false, "second trigger (REST + socket together) is ignored");
    for (const k of APPS[app]) assert.equal(h.storage.getItem(k), null, k);
    assert.deepEqual([h.log.disconnects, h.log.cleared, h.log.redirects], [1, 1, ["/login"]]);
    assert.match(h.log.notices[0], /deactivated/i);
    assert.equal(h.session.getItem(core.SESSION_NOTICE_KEY), h.log.notices[0], "message survives the page load");
  });
  await test(`A. ${app}: the login page shows the notice once`, async () => {
    const h = harness(app); h.endSession("SESSION_EXPIRED");
    const shown = []; assert.match(core.showSessionNotice({ session: h.session, notify: (m) => shown.push(m) }), /expired/i);
    assert.equal(core.showSessionNotice({ session: h.session, notify: (m) => shown.push(m) }), null);
    assert.equal(shown.length, 1);
  });
  await test(`A. ${app}: already on the login page → nothing happens (no loop)`, async () => {
    const h = harness(app, { onLogin: true });
    assert.equal(h.endSession("ACCOUNT_INACTIVE"), false);
    assert.equal(h.storage.getItem(APPS[app][0]), "x"); assert.equal(h.log.redirects.length, 0);
  });
  await test(`A. ${app}: auth refusals end the session; network/server errors do NOT`, async () => {
    for (const m of ["Socket auth failed: account inactive", "User not found", "Socket auth failed: invalid signature", "Socket auth failed: jwt expired", "Socket auth failed: jwt malformed", "Socket auth failed: SESSION_REVOKED", "Socket auth failed: DEVICE_REVOKED"]) assert.ok(core.isAuthFailure(m), m);
    for (const m of ["xhr poll error", "websocket error", "timeout", "Socket auth failed: Cannot connect to restaurant database. Check your MONGO_URI.", "Server not configured", "", undefined]) assert.ok(!core.isAuthFailure(m), String(m));
    assert.equal(core.reasonFromSocketError("Socket auth failed: account inactive"), "ACCOUNT_INACTIVE");
    assert.equal(core.reasonFromSocketError("Socket auth failed: jwt expired"), "SESSION_EXPIRED");
  });
}

// ── B. integration ───────────────────────────────────────────────────────
const sreq = createRequire(SERVER_DIR + "/package.json");
const areq = createRequire(path.join(REPO, "admin/package.json"));
const { MongoMemoryReplSet } = sreq("mongodb-memory-server");
const mongoose = sreq("mongoose");
const jwt = sreq("jsonwebtoken");
const { io: ioc } = areq("socket.io-client");
const JWT_SECRET = "session-ended-test-secret-0123456789";
process.env.JWT_SECRET = JWT_SECRET; delete process.env.MONGO_URI;
const { getModels } = await import(pathToFileURL(SERVER_DIR + "/config/getModels.js").href);
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
const uri = replSet.getUri("zen_session_end");
if (!/^mongodb:\/\/127\.0\.0\.1:\d+/.test(uri)) throw new Error("refusing non-local uri");
const conn = await mongoose.createConnection(uri).asPromise();
const M = getModels(conn);
await Promise.all(Object.values(M).map((m) => m.init()));
await M.RestaurantProfile.create({ restaurantName: "Session Cafe", timezone: "Asia/Kolkata" });
const mk = (o) => M.User.create({ status: "Active", ...o });
const U = {
  admin: await mk({ name: "Admin", phone: "9300000001", role: "admin", isAdmin: true }),
  manager: await mk({ name: "Manager", phone: "9300000002", role: "manager" }),
  waiter: await mk({ name: "Waiter", phone: "9300000003", role: "waiter" }),
  chef: await mk({ name: "Chef", phone: "9300000004", role: "chef" }),
  waiter2: await mk({ name: "Waiter Two", phone: "9300000005", role: "waiter" }),
};
const tok = (u) => jwt.sign({ id: String(u._id) }, JWT_SECRET, { expiresIn: "1h" });
const PORT = 5121;
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
let child = null;
const startServer = async () => {
  const env = { ...process.env, MONGO_URI: uri, JWT_SECRET, PORT: String(PORT), NODE_ENV: "production", DISABLE_BACKGROUND_JOBS: "true",
    FIREBASE_PROJECT_ID: "local-session", FIREBASE_CLIENT_EMAIL: "s@local-session.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: privateKey };
  for (const k of Object.keys(env)) if (/^(PHONEPE|TWILIO|MSG91|CLOUDINARY|DEPLOYMENT_MODE)/.test(k)) delete env[k];
  child = spawn(process.execPath, [SERVER_DIR + "/server.js"], { cwd: HERE, env, stdio: "ignore" });
  for (let i = 0; i < 400; i++) { if ((await get("/api/health").catch(() => 0)) === 200) return; await sleep(50); }
  throw new Error("server did not start");
};
const stopServer = async () => { child.kill(); await new Promise((r) => child.once("exit", r)); };
const get = (p) => new Promise((resolve, reject) => http.get({ host: "127.0.0.1", port: PORT, path: p }, (res) => { res.resume(); resolve(res.statusCode); }).on("error", reject));
const patchStatus = (id, status) => new Promise((resolve, reject) => {
  const body = JSON.stringify({ status });
  const q = http.request({ host: "127.0.0.1", port: PORT, method: "PATCH", path: `/api/admin/employees/${id}/status`, headers: { authorization: `Bearer ${tok(U.admin)}`, "content-type": "application/json", "content-length": Buffer.byteLength(body) } }, (res) => { res.resume(); resolve(res.statusCode); });
  q.on("error", reject); q.write(body); q.end();
});

// One "app instance": socket + ender wired like <app>/src/services/socketService.js.
const openApp = (app, user) => {
  const h = harness(app); const core = cores[app];
  const calls = [];
  const end = (reason) => { calls.push(reason); h.endSession(reason); if (h.log.disconnects) s.disconnect(); };
  const s = ioc(`http://127.0.0.1:${PORT}`, { auth: { token: tok(user) }, transports: ["websocket"], reconnectionDelay: 200, reconnectionDelayMax: 400 });
  const errors = [];
  s.on("auth:session_ended", (p) => end(p?.reason));
  s.on("connect_error", (err) => { errors.push(err?.message); if (core.isAuthFailure(err?.message)) end(core.reasonFromSocketError(err.message)); });
  return { app, s, h, calls, errors, ready: new Promise((r) => (s.connected ? r() : s.once("connect", r))) };
};

await startServer();
try {
  const adminApp = openApp("admin", U.admin);
  const managerApp = openApp("admin", U.manager);
  const waiterApp = openApp("waiter", U.waiter);
  const chefApp = openApp("kitchen", U.chef);
  const waiter2App = openApp("waiter", U.waiter2);
  await Promise.all([adminApp, managerApp, waiterApp, chefApp, waiter2App].map((a) => a.ready));

  for (const [label, app, user] of [["Admin app (manager)", managerApp, U.manager], ["Waiter app", waiterApp, U.waiter], ["Kitchen app (chef)", chefApp, U.chef]]) {
    await test(`B. ${label}: deactivated while connected → session ended (ACCOUNT_INACTIVE), login cleared, redirected, socket stopped`, async () => {
      assert.equal(await patchStatus(user._id, "Inactive"), 200);
      for (let i = 0; i < 50 && !app.calls.length; i++) await sleep(50);
      assert.deepEqual(app.calls.slice(0, 1), ["ACCOUNT_INACTIVE"]);
      assert.equal(app.h.storage.getItem(APPS[app.app][0]), null);
      assert.deepEqual(app.h.log.redirects, ["/login"]);
      assert.match(app.h.log.notices[0], /deactivated/i);
      await sleep(600);
      assert.equal(app.s.connected, false, "no reconnection");
    });
  }
  await test("B. the same deactivated tokens are refused on a fresh connect, recognised as an auth failure", async () => {
    const again = openApp("waiter", U.waiter);
    for (let i = 0; i < 60 && !again.calls.length; i++) await sleep(50);
    assert.equal(again.s.connected, false);
    assert.deepEqual(again.calls.slice(0, 1), ["ACCOUNT_INACTIVE"]);
    again.s.disconnect();
  });
  await test("B. active sessions are preserved: the admin and another waiter stay connected, no session end", async () => {
    assert.equal(adminApp.s.connected, true); assert.equal(waiter2App.s.connected, true);
    assert.deepEqual([adminApp.calls.length, waiter2App.calls.length], [0, 0]);
    assert.equal(adminApp.h.storage.getItem("adminToken"), "x");
  });
  await test("B. a server restart (network-type errors) logs nobody out; active apps reconnect by themselves", async () => {
    await stopServer();
    for (let i = 0; i < 40 && !adminApp.errors.length; i++) await sleep(100);
    assert.ok(adminApp.errors.length > 0, "the admin socket saw connection errors while the server was down");
    assert.ok(adminApp.errors.every((m) => !cores.admin.isAuthFailure(m)), JSON.stringify(adminApp.errors));
    await startServer();
    for (let i = 0; i < 80 && !(adminApp.s.connected && waiter2App.s.connected); i++) await sleep(100);
    assert.equal(adminApp.s.connected, true); assert.equal(waiter2App.s.connected, true);
    assert.deepEqual([adminApp.calls.length, waiter2App.calls.length], [0, 0]);
    assert.equal(adminApp.h.storage.getItem("adminToken"), "x");
  });
  for (const a of [adminApp, managerApp, waiterApp, chefApp, waiter2App]) a.s.disconnect();
} finally {
  await stopServer().catch(() => {});
  await conn.close(); await replSet.stop();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
