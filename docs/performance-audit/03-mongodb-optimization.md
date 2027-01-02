# 03 — MongoDB optimization

All plans below are `explain("executionStats")` on the 75,000-order synthetic database
(08 §5). **No production index was created, dropped or inspected.** The production index list
should be compared with the schema declarations below before any change (roadmap step 0).

## 1. Existing `orders` indexes (from `config/getModels.js`, confirmed on the test DB)

| Index | Used by (measured) | Verdict |
|---|---|---|
| `_id` | everything by id | keep |
| `orderId` unique | lookup by number | keep |
| `idempotencyKey` unique, **partial** `$type: string` | **not used by the placeOrder lookup** (COLLSCAN); still enforces uniqueness on insert | keep the index, **fix the query** (M1) |
| `status, createdAt` | ticks, kitchen board, today's revenue, auto-send | keep, the workhorse |
| `createdAt` | list pages, date ranges | keep |
| `tableSession` | AC-room check, table sessions | keep |
| `confirmedAt`, `deliveredAt`, `completedAt`, `paidAt` | staff reports | keep. Four single-field indexes cost write time on every status change, acceptable at this volume |
| `parentOrder` partial (objectId) | follow-ups (`$or` with `_id`) | keep. Queries pass an ObjectId, so the planner can use it |
| `payment.merchantTransactionId` partial (string) | legacy fallback only; same `$type` problem as idempotency | fix the query (M1) |

There is **no index on `user`**, `orderType`, `paymentStatus` or `billStatus`. Only `user` is worth
adding now (M2). The others are served well enough by the `createdAt` index with a filter,
because those filters are not selective.

## 2. Recommendations

### M1 — Make the partial indexes usable (query change, no index change)

* **Current problem.** `findOne({ idempotencyKey })` → COLLSCAN of the whole collection on every new
  order (measured: 60,000 docs examined, 0 returned).
* **Root cause.** The planner does not treat `field: "<string>"` as implying the partial filter
  `{ field: { $type: "string" } }`.
* **Proposed solution.** Query `{ idempotencyKey: { $eq: key, $type: "string" } }`
  (`services/orderService.js:203` and `:405`). Query `{ "payment.merchantTransactionId": { $eq: id,
  $type: "string" } }` (`services/paymentService.js:799`). Measured: IXSCAN, 0 docs examined.
* **Expected benefit.** `POST /orders` stops scaling with history: 172 → ≈ 30 ms at 75k
  (ESTIMATE, from the 10k baseline).
* **Risk.** Very low. Same results: the key is always a string, and the index already enforces
  uniqueness.
* **Files.** `services/orderService.js`, `services/paymentService.js`.
* **Testing.** `test/placeOrderIdempotency.test.js`, `test/paymentReconciliation.test.js`,
  `test/phonePeWebhook.test.js`, plus a new explain assertion in a replica-set test.

### M2 — Add `{ user: 1, createdAt: -1 }` on orders

* **Current problem.** `GET /orders/my` (`controllers/orderController.js:179`) examined 35,189 docs
  for 20 results (71 ms) at 75k, and the whole collection for a customer with fewer than 20 orders.
* **Root cause.** No index starts with `user`. The planner walks `createdAt` and filters.
* **Proposed solution.** Declare `orderSchema.index({ user: 1, createdAt: -1 })`. Build it **by
  hand on Atlas** (rolling/online build), not with `autoIndex` on a busy instance. Also add
  `.lean()` to that query, because it returns plain JSON anyway.
* **Expected benefit.** my-orders 91 ms → < 5 ms (ESTIMATE). Constant with growth.
* **Risk.** Low. Index build load once; ≈ 1 extra index entry per order write (ESTIMATE ≈ 3 MB
  per 75k orders).
* **Files.** `config/getModels.js`, `controllers/orderController.js`.
* **Testing.** Explain assertion (IXSCAN `user_1_createdAt_-1`, docsExamined == nReturned).
  Confirm with Atlas Performance Advisor after deploy.

### M3 — Dashboard: stop scanning history on every order event

* **Current problem / root cause.** See 02 §B2. All-time revenue: FETCH 70,767 docs. `ordersByStatus`
  `$group`: COLLSCAN 75,186 docs. Both run on every order event for every open admin tab.
* **Proposed solution.**
  * Badge counts = `countDocuments({ status: { $in: LIVE_STATUSES } })` (COUNT_SCAN on
    `status_1_createdAt_-1`), or one `countDocuments` per live status in parallel.
  * The full dashboard keeps the same response shape, but `ordersByStatus` restricted to live
    statuses (the only consumer) and `totalRevenue` dropped or computed lazily. **Decision needed**
    (07, open questions).
  * If all-time revenue must stay: a covered index `{ paymentStatus: 1, status: 1, total: 1 }`
    turns FETCH into an index-only scan. That is still O(n), so it is not recommended for the
    per-event path.
* **Expected benefit.** Dashboard 269 → ≈ 40 ms; badge < 5 ms (ESTIMATE).
* **Risk.** Low (display only).
* **Files.** `controllers/adminController.js`, `admin/src/pages/admin/AdminLayout.jsx`.
* **Testing.** Field-by-field comparison on the seeded DB; bench dashboard row.

### M4 — Bound the "All orders" summary and count

* **Current problem.** With no date range, `summary=1` aggregates every COMPLETED+PAID order
  (255 ms at 75k). The waiter's `countDocuments({ status: { $ne: … } })` counts the entire
  collection on every refetch.
* **Proposed solution.** Compute the summary only when a date range is given, or default the All
  view to a range (UX decision). Skip `total` for callers that don't paginate (the waiter list),
  using a `count=0` query option.
* **Expected benefit.** All view 305 → ≈ 10–20 ms; waiter list 82 → ≈ 20 ms (ESTIMATE).
* **Risk.** Medium for the UX (the summary figure's meaning changes when no range is set). Low for
  the waiter count.
* **Files.** `controllers/adminController.js`, `admin/src/pages/admin/OrdersPage.jsx`,
  `waiter/src/services/orderService.js`.
* **Testing.** Admin Orders page: totals match Invoices for the same range. Waiter list unchanged.

### M5 — Search that an index can serve

* **Current problem.** `$regex` with `i` on `orderId | guestName | guestPhone`, unanchored. Fine
  at 10k (22 ms), 129 ms at 75k, still O(n).
* **Proposed solution.** Classify the search input: `ORD…` or a pure number → anchored,
  case-sensitive prefix on `orderId` (uses the unique index); 4+ digits → anchored prefix on
  `guestPhone` (needs `{ guestPhone: 1 }`, optional); otherwise keep the current regex, but within
  the selected date range.
* **Risk.** Medium (search behaviour changes slightly), so it needs approval.
* **Files.** `controllers/adminController.js`.

### M6 — Smaller reads on hot paths

| Where | Today | Change |
|---|---|---|
| `protect` / `optionalProtect` | hydrated `User` document (includes `fcmTokens` etc.) on every request | `.lean()` is **not** safe as a drop-in (controllers may call document methods on `req.user`). Audit the users first; low priority |
| `getKitchenOrders` | hydrated docs, then mapped | `.lean()`: output is plain JSON already |
| `getMyOrders` | hydrated, full docs | `.lean()`, optionally exclude `stockDeductions`, `payment.raw`, `statusHistory` |
| `priceItems` | `MenuItem.findById` per line | one `find({ _id: { $in } })`, same results, N → 1 command |
| waiter list | 100 full docs incl. `statusHistory`, `stockDeductions` (269 KB raw) | projection of the fields the list renders. Detail pages fetch by id |
| socket emits | full Mongoose documents serialized per room | see 04 (slim payloads) |

### M7 — Connection handling (`config/db.js`)

* **Current problem.** `getDB` discards a cached connection whose `readyState !== 1` and opens a
  new one. It never closes the old one, and concurrent callers each open their own (R5). Pool
  options are driver defaults (`maxPoolSize` 100, `minPoolSize` 0).
* **Proposed solution.** Keep one connection for the process lifetime. The driver already
  reconnects and retries reads/writes on its own. Store the in-flight connect promise so concurrent
  callers share it, and only replace a connection that is *closed* (readyState 0 after an explicit
  close), closing the old one first. Optionally set `minPoolSize: 2–5` so that the first request
  after a quiet period doesn't pay a TLS handshake to Atlas.
* **Expected benefit.** No pool explosion during Atlas maintenance or elections. Fewer cold TLS
  handshakes (ESTIMATE: tens of ms on the first request after idle; not measured).
* **Risk.** Medium. Connection lifecycle code; needs a failover test.
* **Files.** `config/db.js`.
* **Testing.** Replica-set test: step down the primary (`replSetStepDown`) while firing requests,
  then assert a single connection and no errors after the election.

## 3. What NOT to do

* Don't `syncIndexes()` or drop indexes programmatically in production. Create indexes by hand on
  Atlas and keep the schema declarations in step (the inventory v3 setup script already follows
  this rule).
* Don't add indexes for `orderType`, `paymentStatus` or `billStatus` alone. They aren't selective;
  the measured plans using `createdAt` plus a filter examine 41 docs for 20 results.
* Don't denormalise counters (e.g. a "live orders count" document) yet. M3 makes the count cheap,
  and a counter would be another thing to keep consistent in transactions.
* Don't migrate data. Nothing here needs a data change.

## 4. Capacity note (ESTIMATE)

Measured average order size is 2.2 KB, so 75k orders ≈ 168 MB of data plus indexes. On Atlas
**M0 (512 MB cap)** that is roughly 2–3 years of data at 200 orders/day. The Atlas tier isn't
recorded in the repo; check it. An archival policy is out of scope, but should be planned before
the cap is reached.
