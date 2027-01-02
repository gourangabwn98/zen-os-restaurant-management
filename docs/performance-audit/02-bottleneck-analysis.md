# 02 — Bottleneck analysis

Numbers come from [08-performance-benchmark.md](08-performance-benchmark.md): **measured locally on
synthetic data** unless marked ESTIMATE. IDs (B = bottleneck, R = reliability/integrity,
S = security found during the audit) are used in the roadmap.

## Summary: the five biggest bottlenecks, ranked by impact

| # | Bottleneck | Measured evidence | Who feels it | Grows with data? |
|---|---|---|---|---|
| **B1** | Every new order runs a **collection scan** for its idempotency key | `POST /orders` 33 → **172 ms** (10k → 75k orders); explain: COLLSCAN of 60,000 docs, 0 returned | Customer placing, admin/waiter "new order" alert, lunch rush (20 at once: **463 ms** p50) | **Yes, linearly**, forever |
| **B2** | Admin **dashboard refetched on every order event**, scanning every order twice | 37 → **269 ms** p50 (433 ms of DB time per call); COLLSCAN 75k + FETCH 70k | Admin (sidebar badges), plus DB load on every event for every open admin tab | **Yes, linearly** |
| **B3** | **Many sequential DB round trips** on the write path, times Atlas RTT | place = 12, accept = 11, ready = 4 sequential; +1 auth lookup on every request | Everyone, on every action | No, but **multiplied by RTT (unknown; measure first)** |
| **B4** | **Waiter app refetches 100 full orders on every event** (after a 300 ms debounce) and polls every 30 s even when live | 22 → **82 ms** server; 269 KB raw / 22 KB gzip per refetch; full `countDocuments` over the collection | Waiter "sees the update": ≈ 300 ms debounce + RTT + 82 ms + mobile download | **Yes** (the count) |
| **B5** | **Unbounded scans** in the admin "All orders" default view, search, and customer "My orders" | summary 37 → **305 ms**; search → 129 ms; my-orders → 91 ms (35k docs examined for 20 results) | Admin Orders → All, Invoices; customer order history | **Yes, linearly** |

Not bottlenecks (measured, so don't spend effort here): Socket.IO transport (<1 ms, events arrive
before the HTTP response), the event loop (never blocked; max +11 ms over the floor in a 20-order
burst), kitchen endpoints (3.6 ms, 3 KB), background ticks (≈2 DB commands/s, <3 % CPU), the menu
endpoint (7 ms, 2.4 KB gzip), and CPU (20 % of one core during a 20-order burst at 75k).

---

## B1 — Idempotency lookup is a full collection scan

* **Current problem.** `placeOrderTx` (`services/orderService.js:203`) runs
  `Order.findOne({ idempotencyKey })` for every order that carries a key (the customer app always
  sends one). In the normal case, a new key, nothing matches, so MongoDB reads **every document**.
* **Root cause.** The only index on the field is *partial*: `{ idempotencyKey: 1 }` with
  `partialFilterExpression: { idempotencyKey: { $type: "string" } }` (`config/getModels.js:574`).
  The query planner uses a partial index only when the query *implies* the filter expression, and
  it does not infer `$type: "string"` from an equality match. Measured: plain equality → `COLLSCAN`;
  `{ $eq: key, $type: "string" }` → `IXSCAN idempotencyKey_str_unique`, 0 docs examined.
  The same pattern affects the race-path lookup (`orderService.js:405`) and the legacy PhonePe
  fallback `findOne({ "payment.merchantTransactionId": … })` (`services/paymentService.js:799`,
  only reached when no `PaymentAttempt` matches).
* **Proposed solution.** Change the query only: `Order.findOne({ idempotencyKey: { $eq: key,
  $type: "string" } })` at both places, and the same form for the merchant-transaction fallback.
  **No index change. No semantic change:** the key is already validated as a string, and the
  unique index still enforces uniqueness on insert.
* **Expected benefit (ESTIMATE from measurements).** `POST /orders` at 75k: 172 → ≈ 30–35 ms
  server time (the 10k figure, which is already mostly non-scan work), and flat from then on.
  The 20-order burst returns to ≈ 170 ms or less. The customer → admin/waiter notification speeds up
  by the same amount, because the emit waits for this work.
* **Risk.** Very low. A read-only query shape change. The failure mode is "falls back to a scan"
  (today's behaviour), never a wrong answer.
* **Files.** `restaurant-server/services/orderService.js`, `restaurant-server/services/paymentService.js`.
* **Testing.** `test/placeOrderIdempotency.test.js` must still pass (replay returns the same order,
  race → 200 with the original). Add a replica-set test that asserts `explain()` uses
  `idempotencyKey_str_unique`. Re-run `bench.mjs 75000`: the placeOrder p50 must fall below 50 ms.

## B2 — Dashboard recomputed from all orders on every order event

* **Current problem.** `AdminLayout` calls `getDashboard()` on mount and, via
  `useLiveOrders(refreshCounts, { debounceMs: 800 })`, again after **every** order/table event burst.
  It does this only to show the "active orders" sidebar badge. `getDashboardStats`
  (`controllers/adminController.js:25`) runs, among others:
  * an all-time revenue aggregate (PAID, ≠CANCELLED): **70,767 docs fetched, 267 ms**. Its
    output `stats.totalRevenue` is **read by no app in the repo** (grep: admin, waiter, kitchen,
    customer);
  * `ordersByStatus` = `$group` over the whole collection: **COLLSCAN 75,186 docs, 143 ms**. The
    only consumer is the badge, which needs counts of the 5 live statuses.
* **Root cause.** One endpoint serves two very different needs: cheap badge counts on every event,
  and the dashboard page. Its heaviest parts scale with order history.
* **Proposed solution.** (a) Compute the badge from indexed counts of live statuses only
  (`countDocuments({ status: { $in: LIVE } })` → COUNT_SCAN on `status_1_createdAt_-1`), via a
  lightweight option on the same endpoint (`?part=badges`) or a small dedicated endpoint, and use
  it from `AdminLayout.refreshCounts`. (b) In the full dashboard, restrict `ordersByStatus` to the
  live statuses, or serve it from the indexed counts. Remove or lazy-load `totalRevenue` once
  confirmed unused by anything outside this repo (decision for you: see 07, open questions).
  The response shape stays backward compatible.
* **Expected benefit (ESTIMATE).** Badge refresh 269 ms → < 5 ms. About 430 ms of DB work removed
  per order event per open admin tab. Dashboard page first paint at 75k drops from ≈ 270 ms to
  ≈ 40 ms.
* **Risk.** Low. Display-only numbers. Revenue rules stay in `revenueOrderMatch` (unchanged).
* **Files.** `restaurant-server/controllers/adminController.js`, `admin/src/pages/admin/AdminLayout.jsx`,
  `admin/src/services/adminService.js`.
* **Testing.** Unit test: badge count == the number of orders in live statuses (and excludes
  `AWAITING_PAYMENT` exactly as today's filter does). Compare dashboard response fields with the
  current ones on the same seeded DB. Bench: the dashboard row.

## B3 — Sequential round trips × Atlas RTT

* **Current problem.** The measured sequential DB round trips are: place = 12, accept+send = 11,
  chef ready = 4, menu = 3, quote = 4. Every authenticated request starts with `User.findById`
  (`middleware/authMiddleware.js:70`), and a waiter write adds `AttendanceSession.findOne`.
* **Root cause.** Natural data dependencies, plus a few avoidable ones:
  * `nextOrderId` does `Counter.findById` *then* `findOneAndUpdate` (2 trips where 1 suffices on the
    hot path);
  * `priceItems` runs one `MenuItem.findById` per cart line (parallel, so N commands but 1 wave);
  * `sendToKitchenTx` reads the order, then the user, then opens the transaction;
  * `updateOrderStatus` reads `previousStatus` with an extra query before the transition, which
    reads the order again.
* **Proposed solution.**
  1. **Measure the RTT first** (roadmap step 0). If Render and Atlas are in different regions,
     move one of them. That is zero code and the largest possible win.
  2. Then trim: counter fast path (try `$inc` without upsert first and seed only if missing, so
     behaviour is identical); one `MenuItem.find({ _id: { $in } })` in `priceItems`;
     `previousStatus` taken from the document the transition already loads. Only if the RTT is high:
     a short-TTL, in-process cache of the auth user (invalidated on status change), kept optional.
* **Expected benefit (ESTIMATE).** Each removed trip saves 1 × RTT on that action: 2–4 trips on
  place and status changes. See the 08 §7 table.
* **Risk.** Low for the counter and `$in` (same results, covered by `test/orderNumber.test.js` and
  pricing tests). Medium for auth caching (a deactivation must still apply immediately), so it is
  deferred and opt-in only.
* **Files.** `utils/orderNumber.js`, `utils/pricing.js`, `controllers/adminController.js`
  (`updateOrderStatus`), optionally `middleware/authMiddleware.js`.
* **Testing.** Existing tests plus a round-trip counting test (like `test/menuOrderPerf.test.js`,
  which already fakes an RTT per call). Bench: the "sequential round trips" column.

## B4 — Waiter app refetch-per-event and blind polling

* **Current problem.** `waiter/src/pages/OrdersPage.jsx` calls `getAllOrders({ limit: 100 })` on
  every order event (through `useLiveOrders`, 300 ms debounce), **and** every 30 s
  unconditionally, **and** on focus/visibility. `TablesPage` and `OrderDetailPage` poll every 30 s
  too. The server answers with 100 fully populated orders plus `countDocuments(filter)`.
  For a waiter that filter is `status ≠ AWAITING_PAYMENT`, a count over essentially the whole
  collection (82 ms at 75k).
* **Root cause.** The waiter app never adopted the admin `OrdersPage` pattern of applying the
  event payload in place.
* **Proposed solution.** Apply `order:*` payloads in place (upsert by `_id`, with a freshness guard,
  see R4). Keep the full refetch only on reconnect (`useLiveOrders(load, { events: false })`) and
  poll only while disconnected (the hook already does that). Server side: let the waiter list skip
  `countDocuments` (it is not used for pagination there) or bound it by date.
* **Expected benefit (ESTIMATE).** The waiter sees changes ≈ 300 ms + RTT + 82 ms sooner
  (event-only path ≈ event latency, 8–30 ms locally). About 95 % fewer waiter list requests.
  Server load no longer grows with history.
* **Risk.** Medium-low. The list must stay correct when events are missed; covered by the
  reconnect refetch that already exists.
* **Files.** `waiter/src/pages/OrdersPage.jsx`, `waiter/src/pages/TablesPage.jsx`,
  `waiter/src/pages/OrderDetailPage.jsx`, `waiter/src/hooks/useLiveOrders.js`,
  `restaurant-server/controllers/adminController.js`.
* **Testing.** `npm run build` (the correctness gate). A manual two-device check (place, accept,
  ready, served while watching the waiter list). A network-drop test (airplane mode during a status
  change → list correct after reconnect).

## B5 — Unbounded scans in list views

* **Current problem / root cause.**
  * Orders → All, default (no date): `summary=1` aggregates **every** COMPLETED+PAID order
    (70,701 fetched, 255 ms), and `countDocuments` runs on every page change.
  * Search is an unanchored, case-insensitive regex on 3 fields (no index can serve it).
  * `GET /orders/my` filters on `user` with no `user` index: 35,189 docs examined for 20 results.
  * `getAllInvoices` returns every invoice with no limit (`adminController.js`).
* **Proposed solution.** Add index `{ user: 1, createdAt: -1 }` (see 03). Make the summary use the
  same date range the list shows, or compute it only when a range is set (UX decision). Search:
  anchored prefix matching for order IDs and phone numbers (`^ORD`, digits) so an index can be
  used, and keep the free-text name search bounded by date. Paginate `getAllInvoices`.
* **Expected benefit (ESTIMATE).** my-orders 91 → < 5 ms. The All view's p50 drops from 305 ms to
  the ≈ 10 ms the page query itself costs.
* **Risk.** Low for the index (built online on Atlas; size ≈ 3 MB per 75k orders, ESTIMATE). Medium
  for summary/search semantics, which change what admins see, so it needs your decision.
* **Files.** `config/getModels.js` (index declaration), `controllers/adminController.js`,
  `controllers/orderController.js`, admin `OrdersPage` / Invoices (if the UX changes).
* **Testing.** `explain()` assertions on a replica-set test. Bench rows "orders all p1+summary",
  "search" and "customer my orders".

---

## Reliability and data-integrity findings (Phase 4)

| ID | Finding | Evidence | Impact |
|---|---|---|---|
| **R1** | Events missed during a disconnect are never replayed | measured: an order placed while the admin socket was down never arrived as an event; the apps refetch on `connect` | Admin/waiter/kitchen recover by refetch (OK). **Customer order page does not**, see R2 |
| **R2** | Customer order-tracking socket never **re-joins** `order:{id}` after a reconnect | `customer/src/services/socketService.js` emits `join-order` once; server rooms are per connection | After a phone lock or network switch, the customer's status silently stops updating until refresh |
| **R3** | Kitchen reconnect `backfill()` adds orders silently | `kitchen/src/pages/KitchenBoardPage.jsx` marks backfilled orders as seen, with no sound or toast | A KOT that fired while the kitchen tablet was offline appears on the board **without an alert**. The paper KOT still prints through the print-service queue |
| **R4** | No freshness guard on upserts | admin `upsertOrder`, kitchen `upsertOrderSilently` merge any payload; `fetchOrders` replaces the whole list | An in-flight refetch that resolves after a newer event can briefly show an older status (until the next event) |
| **R5** | Connection cache can multiply pools during an Atlas failover | `config/db.js`: when `readyState !== 1` it drops the cached connection and opens a new one, never closing the old one and not de-duplicating concurrent callers | During a primary election, concurrent requests could each open a new 100-socket pool. Code-evident, **not reproduced** |
| **R6** | No `connect_error` handling in any app | repo-wide grep | An expired or revoked JWT leaves the live feed silently dead. The admin falls back to 30 s polling only while disconnected |
| R7 | Auto-send tick granularity | 15 s interval | KOT fires 0–15 s after the edit window (a latency cost, not a correctness one) |

Verified **safe** (keep as is): order creation is idempotent (partial unique index plus replay
handling); status changes are conditional `findOneAndUpdate` calls (no lost updates between
admin and chef racing); send-to-kitchen is one transaction (status, stock, KOT); KOT/Bill jobs are
unique by order; payment promotion goes only through `applyPhonePeResult` (atomic); MongoDB is
the source of truth and every app rebuilds from REST. **Socket.IO is never the only storage.**

## Security findings surfaced by the audit (report only, not performance)

| ID | Finding | Evidence |
|---|---|---|
| **S1** | **Full order documents (customer phone, name, statusHistory actor names, totals) are broadcast to every connected socket, including unauthenticated guests and chefs**, via the legacy events `new-order`, `order-status-updated` and `order-rejected` sent to the `tenant` room (`sockets/socket.js` `emitOrderConfirmed`, `emitOrderStatusChanged`, `emitOrderCancelled`) | **Measured**: a guest socket with no token received 4 events / 11.8 KB per order containing the customer's phone. No client listens to these events. This contradicts the CLAUDE.md room rules ("chef never gets PII") |
| S2 | Socket handshake in cloud mode doesn't refuse `status: "Inactive"` users (REST does) | `sockets/socket.js`: the Inactive check is inside `localMode &&` |
| S3 | `GET /api/test-whatsapp/:phone` is public and sends a WhatsApp message to any number | `server.js`, no auth middleware |
| S4 | `app.set("trust proxy")` is not set, so behind Render's proxy `req.ip` is the proxy; the per-IP limiter on `/delivery/track/:token` is then shared by all customers | `routes/deliveryRoutes.js` `byIp(60)`. Plausible; depends on Render's proxying |

S1 is also a performance item (wasted fan-out: every browsing customer receives every order's full
document). It is the first item in the roadmap because removing it is both the safest change and a
data-protection fix.
