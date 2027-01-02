// READ-ONLY index diff: declared (Mongoose schemas) vs existing (a database).
// Shows, BEFORE a deploy, which declared indexes Mongoose autoIndex would build
// on the first server start (= "missing"), plus manual indexes
// (restaurant-server/config/manualIndexes.js) and indexes that exist but are
// declared nowhere ("extra"). Doc 16 §2.
//   MONGO_URI=<staging or production URI> node docs/performance-audit/benchmarks/index-diff.mjs
// Safety: the schemas are registered on a SEPARATE, never-connected Mongoose
// connection, so nothing can be built; the database connection uses
// autoIndex:false + autoCreate:false and only runs listIndexes /
// listCollections. It prints collection names and index keys/names — never the
// URI, a host name or any document.
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER_DIR = (process.env.BENCH_SERVER_DIR || path.resolve(HERE, "../../../restaurant-server")).split(path.sep).join("/");
const mongoose = createRequire(SERVER_DIR + "/package.json")("mongoose");
const uri = process.env.MONGO_URI;
if (!uri) { console.error("MONGO_URI is not set"); process.exit(1); }
process.env.JWT_SECRET ||= "index-diff-unused"; // some modules read it at import time; never used here

const { getModels } = await import(pathToFileURL(SERVER_DIR + "/config/getModels.js").href);
const { MANUAL_INDEXES } = await import(pathToFileURL(SERVER_DIR + "/config/manualIndexes.js").href);

const keyStr = (k) => JSON.stringify(k);
const declared = new Map(); // collection → [{ key, options }]
const offline = mongoose.createConnection(); // never opened
offline.config.autoIndex = false; offline.config.autoCreate = false; // belt and braces
for (const model of Object.values(getModels(offline))) {
  if (model.schema.options.autoIndex === false) continue; // not built by Mongoose either (inventory v3)
  const coll = model.collection.collectionName;
  const list = declared.get(coll) || [];
  for (const [key, options] of model.schema.indexes()) list.push({ key, options, source: "schema" });
  for (const [p, t] of Object.entries(model.schema.paths)) if (t.options?.unique || t.options?.index) list.push({ key: { [p]: 1 }, options: { unique: !!t.options.unique }, source: "path" });
  declared.set(coll, list);
}

const conn = await mongoose.createConnection(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000, maxPoolSize: 1 }).asPromise();
const existingColls = new Set((await conn.db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
const report = { missingDeclared: [], manual: [], extra: [] };
const have = async (coll) => (existingColls.has(coll) ? (await conn.db.collection(coll).listIndexes().toArray()) : []);
for (const [coll, list] of declared) {
  const idx = await have(coll);
  const haveKeys = new Set(idx.map((i) => keyStr(i.key)));
  for (const d of list) if (!haveKeys.has(keyStr(d.key))) report.missingDeclared.push({ collection: coll, key: d.key, unique: !!d.options?.unique, collectionExists: existingColls.has(coll) });
  const declaredKeys = new Set(list.map((d) => keyStr(d.key)).concat([keyStr({ _id: 1 })]));
  for (const i of idx) if (!declaredKeys.has(keyStr(i.key)) && !MANUAL_INDEXES.some((m) => m.collection === coll && keyStr(m.key) === keyStr(i.key))) report.extra.push({ collection: coll, name: i.name, key: i.key });
}
for (const m of MANUAL_INDEXES) {
  const present = (await have(m.collection)).some((i) => keyStr(i.key) === keyStr(m.key));
  report.manual.push({ collection: m.collection, name: m.options.name, key: m.key, present });
}
await conn.close();
console.log(JSON.stringify({
  note: "missingDeclared = indexes Mongoose autoIndex WOULD BUILD on the next server start against this database",
  ...report,
}, null, 2));
process.exit(0);
