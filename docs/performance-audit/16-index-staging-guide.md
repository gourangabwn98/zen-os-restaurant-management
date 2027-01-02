# 16 — Index staging guide: `orders { user: 1, createdAt: -1 }`

**No index was created in staging or production.** This is the procedure for the owner. Every
command below is for **staging first**. Production needs separate, explicit approval.

## 1. What was verified in the code

| Check | Finding |
|---|---|
| Existing index on `orders` starting with `user` | **none** among the declared indexes (`config/getModels.js`). The real production list is unknown (09): run §2 |
| Schema declaration | **Removed from the schema on purpose** (it had been added in Phase 1). `getModels.js` now has a comment pointing to `config/manualIndexes.js`, the single spec of manual indexes, with name `user_1_createdAt_-1` |
| `autoIndex` | `config/db.js` doesn't set it, so Mongoose default **on**: at startup every index declared in a schema that is missing in the database gets built. This is why a new index must not be declared in a schema until it has been built by hand. Exception: `config/inventoryV3Models.js` uses `autoIndex: false` (built by `scripts/setup-inventory-v3.js`) |
| `syncIndexes()` | **not used anywhere** in the repo (nothing ever *drops* indexes automatically) |
| Other index-building code | `scripts/importMenu.js` calls `MenuItem.createIndexes()` (operator script, menu items only); `scripts/localSandbox.js` and the tests call `model.init()` on local throwaway databases only |
| Queries served | only `GET /api/orders/my` (`Order.find({ user }).sort({ createdAt: -1 }).limit(20)`) filters orders by `user` |
| Without the index | results are correct but slow (measured locally at 75k orders: 40,748 docs examined for 20 returned, 94 ms p50) |
| With the index | 20 / 20 examined, ≈ 10 ms p50 ([LOCAL], 11 §4) |

**Consequence:** deploying this code **cannot** create the index. After it is built by hand, the
code uses it automatically (the planner picks it).

## 2. Before building: read-only inventory (staging, then production)

From a shell that can reach the cluster (the Render shell for production), with that environment's
`MONGO_URI`:

```
node docs/performance-audit/benchmarks/index-diff.mjs
```

Read-only (`listCollections`, `listIndexes` only; schemas on a never-connected connection;
`autoIndex`/`autoCreate` off). It prints:

* `missingDeclared`: indexes declared in the schemas but **absent** in that database. **Mongoose
  would build these on the next server start.** Must be empty, or reviewed, before a production
  deploy (this is pre-existing behaviour, independent of this change).
* `manual`: the manual indexes and whether each is present.
* `extra`: indexes present but declared nowhere.

Verified locally: it detected a deliberately dropped `paidAt_-1`, reported the manual index, and the
index count was identical before and after the run.

Equivalent in `mongosh`:
```js
db.orders.getIndexes().map(i => ({ name: i.name, key: i.key }))
```

## 3. Create on staging

```js
// mongosh, connected to STAGING
use <staging database name>
db.orders.createIndex({ user: 1, createdAt: -1 }, { name: "user_1_createdAt_-1" })
```

* Online build (MongoDB ≥ 4.2): reads and writes continue; brief locks only at start and end.
* Expected time: seconds at this data size ([ESTIMATE]).
* Idempotent: running it again with the same key and name is a no-op.
* Size ([ESTIMATE]): ≈ 3–4 MB per 75k orders; one extra index write per order insert (status changes
  don't touch it: `user` and `createdAt` never change).

Check the build finished:
```js
db.orders.getIndexes().filter(i => i.name === "user_1_createdAt_-1")   // one entry
db.currentOp({ "command.createIndexes": "orders" })                     // empty when done
```

## 4. Verify with `explain("executionStats")`

```js
// any customer id that has orders in this database
const uid = db.orders.findOne({ user: { $type: "objectId" } }, { user: 1 }).user
const ex = db.orders.find({ user: uid }).sort({ createdAt: -1 }).limit(20).explain("executionStats")
ex.queryPlanner.winningPlan                      // expect IXSCAN with indexName "user_1_createdAt_-1", no SORT stage
ex.executionStats.totalDocsExamined              // expect == nReturned
ex.executionStats.nReturned
ex.executionStats.executionTimeMillis
```

Pass criteria: `IXSCAN` on `user_1_createdAt_-1`, **no in-memory `SORT`**, and
`totalDocsExamined == nReturned`. Then open the customer app's "My orders" on staging and confirm the
list is unchanged.

## 5. Rollback

```js
db.orders.dropIndex("user_1_createdAt_-1")
```

No code change is needed for the rollback: nothing declares it, so no server start recreates it.
The query returns the same results, just slower. No data is touched.

## 6. Production (requires separate owner approval)

1. Run §2 against production and keep the output.
2. In a quiet hour, run the §3 command against production.
3. Run §4 against production.
4. Keep `config/manualIndexes.js` as the record. Optionally, once the index exists in production,
   it may be added to the schema later (a no-op on an existing index). That is a separate decision.
