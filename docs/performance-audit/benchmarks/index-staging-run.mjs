// Staging index procedure for the ONE approved manual index (doc 16 / doc 17).
//   MONGO_URI=<STAGING uri> node index-staging-run.mjs --confirm-database <db name> [--apply] [--out file.json]
// Without --apply it is READ-ONLY (inventory + "before" explain only).
// Guards: the database name in MONGO_URI must equal --confirm-database AND
// contain "staging", "stage" or "test" — a production database can't be used
// by accident. It creates only the index in config/manualIndexes.js for
// orders { user: 1, createdAt: -1 }, never drops or modifies any index, never
// writes a document. Prints collection/index metadata and timings only.
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import { performance } from "node:perf_hooks";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER_DIR = (process.env.BENCH_SERVER_DIR || path.resolve(HERE, "../../../restaurant-server")).split(path.sep).join("/");
const mongoose = createRequire(SERVER_DIR + "/package.json")("mongoose");
const { MANUAL_INDEXES } = await import(pathToFileURL(SERVER_DIR + "/config/manualIndexes.js").href);

const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const APPLY = process.argv.includes("--apply");
const confirm = arg("--confirm-database");
const OUT = arg("--out");
const uri = process.env.MONGO_URI;
const fail = (m) => { console.error(m); process.exit(2); };
if (!uri) fail("MONGO_URI is not set");
const spec = MANUAL_INDEXES.find((m) => m.collection === "orders" && JSON.stringify(m.key) === JSON.stringify({ user: 1, createdAt: -1 }));
if (!spec) fail("approved index spec not found in config/manualIndexes.js");

const conn = await mongoose.createConnection(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000, maxPoolSize: 2 }).asPromise();
const dbName = conn.db.databaseName;
if (!confirm || confirm !== dbName) { await conn.close(); fail(`refusing: pass --confirm-database ${"<the database name>"} matching the URI's database`); }
if (!/(staging|stage|test)/i.test(dbName)) { await conn.close(); fail(`refusing: database "${dbName}" does not look like staging (name must contain staging/stage/test)`); }

const orders = conn.db.collection(spec.collection);
const keyStr = (k) => JSON.stringify(k);
const planSummary = (ex) => {
  const w = JSON.stringify(ex.queryPlanner.winningPlan);
  return { stages: (w.match(/"stage":"[A-Z_]+"/g) || []).map((s) => s.slice(9, -1)).join(" > "), index: (w.match(/"indexName":"([^"]+)"/) || [])[1] || null,
    nReturned: ex.executionStats.nReturned, totalKeysExamined: ex.executionStats.totalKeysExamined, totalDocsExamined: ex.executionStats.totalDocsExamined, executionTimeMillis: ex.executionStats.executionTimeMillis, inMemorySort: w.includes('"stage":"SORT"') };
};
const stats = async () => { const s = await conn.db.command({ collStats: spec.collection }); return { count: s.count, sizeBytes: s.size, avgObjSize: s.avgObjSize, totalIndexSizeBytes: s.totalIndexSize, nindexes: s.nindexes }; };

const report = { database: dbName, applied: false, spec: { key: spec.key, name: spec.options.name } };
report.before = { collection: await stats(), indexes: (await orders.indexes()).map((i) => ({ name: i.name, key: i.key, ...(i.unique ? { unique: true } : {}), ...(i.partialFilterExpression ? { partialFilterExpression: i.partialFilterExpression } : {}), ...(i.sparse ? { sparse: true } : {}) })) };
report.equivalent = report.before.indexes.filter((i) => keyStr(i.key) === keyStr(spec.key) || Object.keys(i.key)[0] === "user");
// Sample "My orders" queries: the customer with the most orders, and one with a single order (worst case for the old plan).
const top = await orders.aggregate([{ $match: { user: { $type: "objectId" } } }, { $group: { _id: "$user", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 1 }]).toArray();
const one = await orders.aggregate([{ $match: { user: { $type: "objectId" } } }, { $group: { _id: "$user", n: { $sum: 1 } } }, { $match: { n: 1 } }, { $limit: 1 }]).toArray();
const samples = [top[0], one[0]].filter(Boolean).map((s) => ({ label: s.n === 1 ? "customer with 1 order" : `customer with ${s.n} orders`, user: s._id }));
const explainAll = async () => Promise.all(samples.map(async (s) => ({ sample: s.label, ...planSummary(await orders.find({ user: s.user }).sort({ createdAt: -1 }).limit(20).explain("executionStats")) })));
report.before.myOrders = await explainAll();

if (APPLY) {
  if (report.equivalent.some((i) => keyStr(i.key) === keyStr(spec.key))) {
    report.createResult = "skipped: an index with the same key already exists";
  } else {
    const t = performance.now();
    try { report.createResult = await orders.createIndex(spec.key, spec.options); report.buildMs = Math.round(performance.now() - t); report.applied = true; }
    catch (e) { report.createError = e.message; }
  }
  const ops = await conn.db.admin().command({ currentOp: 1, "command.createIndexes": spec.collection }).catch((e) => ({ inprog: [], error: e.message }));
  report.buildsInProgress = (ops.inprog || []).length;
  report.after = { collection: await stats(), indexPresent: (await orders.indexes()).some((i) => i.name === spec.options.name && keyStr(i.key) === keyStr(spec.key)), myOrders: await explainAll() };
}
await conn.close();
if (OUT) fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(0);
