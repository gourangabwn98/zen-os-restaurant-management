// READ-ONLY Render → MongoDB latency probe (Step 0, doc 09 §5).
// Run it FROM THE RENDER SHELL of the backend service, so it measures the real
// Render → Atlas path with the service's own MONGO_URI:
//   node docs/performance-audit/benchmarks/rtt-probe.mjs        (from the repo root)
//   node ../docs/performance-audit/benchmarks/rtt-probe.mjs     (from restaurant-server/)
// It sends ONLY the admin commands `hello` and `ping`: no collection is read,
// nothing is written, no index is touched. It never prints the URI, a host
// name or any credential — only timings.
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const candidates = [path.resolve(HERE, "../../../restaurant-server"), process.cwd()];
let mongoose;
for (const dir of candidates) { try { mongoose = createRequire(path.join(dir, "package.json"))("mongoose"); break; } catch { /* try next */ } }
if (!mongoose) { console.error("mongoose not found — run from the repo root or restaurant-server/"); process.exit(1); }
const uri = process.env.MONGO_URI;
if (!uri) { console.error("MONGO_URI is not set in this shell"); process.exit(1); }

const N = Number(process.env.PROBE_SAMPLES || 30);
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };
const fmt = (n) => `${n.toFixed(1)} ms`;

const t0 = performance.now();
const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 10000, maxPoolSize: 1, autoIndex: false, autoCreate: false }).asPromise();
const connectMs = performance.now() - t0;
const admin = conn.db.admin();
const hello = await admin.command({ hello: 1 });
const samples = [];
for (let i = 0; i < N; i++) {
  const t = performance.now();
  await admin.command({ ping: 1 });
  samples.push(performance.now() - t);
  await new Promise((r) => setTimeout(r, 100));
}
await conn.close();
const steady = samples.slice(1);
console.log(JSON.stringify({
  measuredAt: new Date().toISOString(),
  where: process.env.RENDER ? "render" : "NOT on Render (result is not the Render→Atlas latency)",
  renderRegionHint: process.env.RENDER_REGION || null,
  connectIncludingTlsAndSrvMs: +connectMs.toFixed(1),
  replicaSetMembers: Array.isArray(hello.hosts) ? hello.hosts.length : null,
  pingSamples: steady.length,
  pingP50: fmt(pct(steady, 50)), pingP95: fmt(pct(steady, 95)), pingAvg: fmt(steady.reduce((a, b) => a + b, 0) / steady.length), pingMax: fmt(Math.max(...steady)),
}, null, 2));
process.exit(0);
