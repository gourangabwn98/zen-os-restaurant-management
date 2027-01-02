// Instrumentation preloaded into the REAL server process (node --import).
// Does not modify any repo file. Exposes stats on 127.0.0.1:STATS_PORT.
import http from "node:http";
import { createRequire } from "node:module";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import { isMainThread } from "node:worker_threads";

if (isMainThread) await main();
async function main() {
const require = createRequire(process.env.SERVER_DIR + "/package.json");
const mongoose = require("mongoose");

let commands = [];
const inflight = new Map();
const orig = mongoose.createConnection.bind(mongoose);
mongoose.createConnection = function (uri, opts = {}) {
  const conn = orig(uri, { ...opts, monitorCommands: true });
  const hook = () => {
    const client = conn.getClient();
    if (!client || client.__perfHooked) return;
    client.__perfHooked = true;
    // Filter SHAPE only (values replaced by their type) — enough to identify a
    // query, never a value. Synthetic data only, but keep the habit.
    const shape = (v) => (v === null || typeof v !== "object" ? typeof v
      : Array.isArray(v) ? "array" : v._bsontype ? v._bsontype
      : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])));
    client.on("commandStarted", (e) => {
      const coll = e.command?.[e.commandName];
      const filter = e.command?.filter || e.command?.query;
      inflight.set(e.requestId, { name: e.commandName, coll: typeof coll === "string" ? coll : "", start: performance.now(), filterShape: filter ? JSON.stringify(shape(filter)) : "" });
    });
    const done = (e, ok) => {
      const s = inflight.get(e.requestId); if (!s) return; inflight.delete(e.requestId);
      commands.push({ ...s, end: performance.now(), ms: e.duration, ok });
      if (commands.length > 200000) commands = commands.slice(-100000);
    };
    client.on("commandSucceeded", (e) => done(e, true));
    client.on("commandFailed", (e) => done(e, false));
  };
  conn.on("connected", hook);
  queueMicrotask(() => { try { hook(); } catch { /* not yet */ } });
  return conn;
};

const eld = monitorEventLoopDelay({ resolution: 10 });
eld.enable();
const boot = performance.now();
let cpu0 = process.cpuUsage(), t0 = performance.now();
const memSamples = [];
setInterval(() => { const m = process.memoryUsage(); memSamples.push({ t: Math.round(performance.now() - boot), rss: m.rss, heapUsed: m.heapUsed }); if (memSamples.length > 5000) memSamples.shift(); }, 1000).unref();

http.createServer((req, res) => {
  if (req.url === "/reset") {
    commands = []; eld.reset(); cpu0 = process.cpuUsage(); t0 = performance.now();
    res.end("ok"); return;
  }
  if (req.url === "/stats") {
    const cpu = process.cpuUsage(cpu0); const wall = performance.now() - t0;
    const m = process.memoryUsage();
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({
      now: performance.now(), uptimeMs: performance.now() - boot,
      commands,
      eventLoop: { min: eld.min / 1e6, mean: eld.mean / 1e6, p50: eld.percentile(50) / 1e6, p95: eld.percentile(95) / 1e6, p99: eld.percentile(99) / 1e6, max: eld.max / 1e6 },
      cpu: { userMs: cpu.user / 1000, systemMs: cpu.system / 1000, wallMs: wall, pct: ((cpu.user + cpu.system) / 1000) / wall * 100 },
      mem: { rss: m.rss, heapUsed: m.heapUsed, heapTotal: m.heapTotal, external: m.external },
      memSamples,
    }));
    return;
  }
  res.statusCode = 404; res.end();
}).listen(Number(process.env.STATS_PORT || 5199), "127.0.0.1");
}
