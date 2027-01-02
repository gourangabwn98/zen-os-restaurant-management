# 10 — Phase 1 implementation report

Date: 2027-01-02 · Repo root `D:/Adds_cafe/Restaurant-Management-System` · branch
`deploy/admin-restaurant-printer-routes` @ `7bc62e3`. The working tree was clean before the
work (only the untracked audit docs). **Not committed, not pushed, not deployed. No production
database, index, Render/Atlas/PhonePe/Firebase setting or environment variable was touched.
No dependency was installed.**

Step 0 findings are in [09](09-production-measurements.md), numbers in [11](11-before-after-benchmarks.md),
security checks in [12](12-security-verification.md), rollout and rollback in [13](13-production-rollout-and-rollback.md).

## Files modified

| File | Change | Item |
|---|---|---|
| `restaurant-server/services/orderService.js` | new exported `idempotencyKeyFilter(key)`; both duplicate-order lookups use it | 1.1 |
| `restaurant-server/sockets/socket.js` | removed 3 tenant-room emits; inactive check in every mode; new `disconnectUserSockets()` | 1.2, 1.5 |
| `restaurant-server/controllers/employeeController.js` | deactivation closes the employee's live sockets | 1.5 |
| `restaurant-server/controllers/adminController.js` | new `getDashboardCounts` + `BADGE_ORDER_STATUSES` (full dashboard untouched) | 1.3 |
| `restaurant-server/routes/adminRoutes.js` | `GET /api/admin/dashboard/counts` (`requireStaff`, same guard as `/dashboard`) | 1.3 |
| `admin/src/services/adminService.js` | `getDashboardCounts()` | 1.3 |
| `admin/src/pages/admin/AdminLayout.jsx` | sidebar badge from `/counts`; full dashboard loaded when the Dashboard page is open | 1.3 |
| `restaurant-server/config/getModels.js` | index declaration `{ user: 1, createdAt: -1 }` | 1.4 |
| `restaurant-server/server.js` | `/api/test-whatsapp/:phone`: `protect` + `requireAdmin` + rate limit + phone validation | 1.6 |
| `restaurant-server/test/placeOrderIdempotency.test.js` | the **fake** `Order.findOne` now understands `{ $eq, $type }` like MongoDB. **No assertion changed** | test support |
| `restaurant-server/test/phase1Performance.test.js` (new) | 16 replica-set tests (1.1, 1.3, 1.4) | tests |
| `docs/performance-audit/benchmarks/*` (new) | `bench.mjs`, `preload.mjs`, `security-verify.mjs`, `rtt-probe.mjs`, `results/` | measurement |

Total source diff: 10 files, +149 / −21 lines.

---

## 1.1 Duplicate-order query

* **Root cause.** The only index on `idempotencyKey` is the partial unique index
  `{ idempotencyKey: 1 }` with `partialFilterExpression: { idempotencyKey: { $type: "string" } }`.
  MongoDB uses a partial index only if the query implies the filter, and a plain
  `{ idempotencyKey: k }` doesn't. Every new order therefore did a **collection scan**
  (measured before: `LIMIT > COLLSCAN`, 75,186 docs examined, 0 returned, 67 ms at 75k).
* **Change.** `Order.findOne(idempotencyKeyFilter(key))` with
  `idempotencyKeyFilter = (key) => ({ idempotencyKey: { $eq: key, $type: "string" } })`, at both
  places: the pre-insert replay check and the post-11000 race lookup.
* **Behaviour preserved.** The key path is a `String`, so Mongoose casts `$eq` exactly as it cast
  the plain value (a numeric key `12345` still matches `"12345"`: tested). Uniqueness is still
  enforced by the same unique index at insert time. The race path is unchanged (`11000` +
  `keyPattern.idempotencyKey` + key present → return the original). Keyless orders still never
  match anything.
* **About "time window" and "restaurant isolation" conditions:** the existing logic has **neither**.
  The key is global and has no expiry, and there is one database per restaurant (single-restaurant
  mode, CLAUDE.md rule 1), so isolation is by deployment. Nothing was added or removed. Tests cover
  "orders outside a window" as "an old key still replays" (unchanged), and two restaurants
  as two separate databases and servers (12 §isolation).
* **Not changed (on purpose):** the similar legacy fallback
  `findOne({ "payment.merchantTransactionId": … })` in `paymentService.js`. The brief forbids
  payment-workflow changes, and that line is reached only when no `PaymentAttempt` matches.
  Listed for a later, separately approved change.

## 1.2 Global Socket.IO broadcasts

* **Root cause.** `emitOrderConfirmed`, `emitOrderStatusChanged` and `emitOrderCancelled` also
  emitted `new-order`, `order-status-updated` and `order-rejected` with the **full order
  document** to `tenant:{key}`, which **every** socket joins (guests, customers on the menu page,
  chefs, riders, printers). Measured before: a guest and a chef received the customer's phone
  number and name; the chef also received totals and payment status.
* **Change.** Those three emits are deleted. Nothing else in the emit helpers changed:
  * **staff room** (admin/manager/waiter) still gets `order:new`, `order:confirmed`,
    `order:status_changed`, `order:cancelled`, `kot:created`, and the staff-room legacy names
    `order-approval-request` and `kot-print`, kept for compatibility. They are authorized
    recipients; removal is roadmap 3.4;
  * **kitchen room** (chef) still gets the PII-stripped `order:status_changed` / `order:cancelled`
    and `kot:created` (`kitchenSafeKot`);
  * **order room** (the owner or a valid guest token) still gets `order:confirmed`,
    `order:status_changed`, `order:cancelled` and `order:payment_changed`, so the legitimate
    customer notifications are unchanged (verified);
  * `menu:updated` still goes to the tenant room (it carries only a timestamp).
* **Consumers of the removed events:** repo-wide search in admin, waiter, kitchen, customer,
  delivery-app and print-service found **none**.
* **Room authorization re-checked** (`join-order`): staff may join any order; a guest only with a
  valid signed guest token; a logged-in non-staff user only if they own the order; chef, rider
  and printer sockets have no path in. Verified: another customer, a guest, a forged guest token
  and a chef all received nothing from the order room (12).

## 1.3 Admin sidebar counts

* **Consumers of the dashboard, checked across the repo:**
  * `AdminLayout` sidebar: only `ordersByStatus` (to count non-COMPLETED/CANCELLED) and
    `stats.totalTables`;
  * `DashboardPage`: `weeklyRevenue`, `stats.totalUsers`, `stats.totalItems`;
  * **`stats.totalRevenue`, `todayRevenue`, `totalOrders`, `totalInvoices` are read by no app in
    this repo.** Because their use outside the repo is unknown, **all-time revenue was NOT removed**.
    `GET /api/admin/dashboard` is byte-for-byte the same handler.
* **Root cause.** The sidebar re-fetched that whole dashboard (all-time revenue aggregate plus a
  `$group` over every order) on every order event, in every open admin tab.
* **Change.**
  * New `GET /api/admin/dashboard/counts` → `{ ordersByStatus: [{_id, count}], activeOrders,
    stats: { totalTables } }`. It is one `countDocuments({ status })` per non-terminal status
    (`ORDER_STATUSES.filter(s => !isTerminalStatus(s))`: AWAITING_PAYMENT, PENDING_CONFIRMATION,
    CONFIRMED, PREPARING, READY, DELIVERED), each an index-only `COUNT_SCAN`, plus the same
    active-table count. Same field names as the dashboard, so the sidebar code reads it unchanged.
  * `AdminLayout`: the badge uses `/counts` on login, on every order event and after a reconnect.
    The full dashboard now loads when the Dashboard page is opened and refreshes on events while
    that page is open, so it is as live as before there, and no longer re-read on every event on
    other pages. If `/counts` returns 404 (admin deployed before the backend), it falls back to the
    full dashboard, i.e. the old behaviour.
* **Semantics preserved:** the badge count equals the old one, per status (tested against the real
  dashboard on the same data). No payment or revenue rule was touched.
* **Date-filter rules** (Orders list: no range = all-time; range = only that range): verified
  unchanged in `getAllOrders`. Phase 1 didn't modify the list.

## 1.4 Customer index preparation

> **Superseded (14, 16):** the declaration described here was later removed from the schema so a
> deploy can't build the index. It is now a manual index (`config/manualIndexes.js`).

* **Query:** `GET /api/orders/my` → `Order.find({ user }).sort({ createdAt: -1 }).limit(20)`
  (`controllers/orderController.js:179`). It is the only orders query filtering on `user`
  (repo search).
* **Existing indexes:** none starts with `user` (03 §1). No equivalent index exists.
* **Definition:** `orderSchema.index({ user: 1, createdAt: -1 })`, name `user_1_createdAt_-1`.
  Equality on `user`, then the sort key, so the query becomes an index walk returning exactly 20.
* **Verified locally:** IXSCAN `user_1_createdAt_-1`, docs examined == returned (tests + 11).
* **Overhead, creation command, rollback:** 13 §3. **Not created in production.**
* **Caveat (important):** Mongoose `autoIndex` is on, so deploying the declaration makes the
  server build the index at startup if it's missing. 13 says to build it by hand first, or to hold
  back this one line.

## 1.5 Deactivated-user socket authentication

* **Root cause.** The handshake refused `status: "Inactive"` only inside `localMode &&`, so in the
  cloud a deactivated account could open a live socket (including the staff feed for a former
  waiter). Already-open sockets also stayed connected after deactivation.
* **Change.**
  1. Handshake: `if (user.status === "Inactive") → refuse`, in every mode. It is the same single
     `User.findById` the handshake already did, so no extra DB lookups and nothing per event.
  2. `disconnectUserSockets(userId)`: after `PATCH /api/admin/employees/:id/status` sets
     `Inactive`, the employee's live sockets get `auth:session_ended` and are disconnected
     (in-process, no DB work). Their reconnect is refused by (1).
* **Already in place, re-verified:** JWT signature and expiry (`jwt.verify`), user existence, role
  and tenant taken from the database and server config, never from the client; room joins as in
  1.2. Legitimate reconnects of active users work (verified).
* **Note:** no app handles `auth:session_ended` yet. A server-initiated disconnect doesn't
  auto-reconnect, so the feed simply stops, and the next REST call already returns 403
  `ACCOUNT_INACTIVE`. A friendly "your account was deactivated" screen is a Phase 2 nicety.

## 1.6 `/api/test-whatsapp/:phone`

* **Root cause.** The route had no middleware: anyone could make the Twilio account send to any
  number.
* **Change.** Same path, method and success response, now behind `protect` → `requireAdmin` (admin
  only; managers excluded, as it isn't an operational tool) → `rateLimit` (the existing in-memory
  limiter: 5 per admin per 10 min) → phone validation `^[6-9]\d{9}$` (the sender prefixes +91).
  Credentials are still read only inside `sendWhatsAppBill` and never returned.
* **Verified:** no token 401; customer/waiter/chef 403; invalid phone 400; admin 200 then 429.
  The limiter runs before validation, so invalid attempts also count toward the limit.

---

## Tests executed

| Suite | Before (unmodified) | After |
|---|---|---|
| Backend, all `restaurant-server/test/*.test.js` | 79 files, **1,059 passed, 6 failed** | 80 files, **1,075 passed, 6 failed** (+16 new, all passing) |
| The 6 failures | `editAfterKitchen` ×1, `menuDescription` ×4, `menuStructure` ×1 | **the same 6 tests, same names**: pre-existing, unrelated to Phase 1 (menu description/structure, edit-after-kitchen), not touched |
| Payment: `paymentLogic` 29, `paymentModes` 30, `paymentReconciliation` 63, `phonePeV2Integration` 57, `phonePeWebhook` 33, `phonePeEnv` 22, `payFirst` 16, `paymentBeforeComplete` 10, `splitPayment` 8 | 268 passed, 0 failed | **268 passed, 0 failed**. No payment code modified |
| Orders: `orderLogic` 28, `placeOrderIdempotency` 4, `editWindow` 24, `orderNumber` 6, `menuOrderPerf` 5, `tableSession` 4, `chefPermissions` 7, `kotCustomer` 10, `coupons` 30 | 118 passed | **118 passed** |
| Auth/duty: `attendance` 17, `dutyMiddleware` 8 | 25 passed | 25 passed |
| New `phase1Performance.test.js` (real replica set) | — | **16 passed, 0 failed** |
| `print-service` `npm test` (13 suites) | — | **129 passed, 0 failed** (untouched; consumes `kot:created`) |
| `admin` `npm run build` + `eslint` on changed files | — | build OK, lint clean |
| Security verification (`benchmarks/security-verify.mjs`, 2 restaurants, real servers and sockets) | **13 pass / 15 fail / 1 open** | **28 pass / 0 fail / 1 open** |

The pre-existing failures were investigated only far enough to confirm they fail identically
before and after the change. They are not caused by Phase 1 and were not "fixed" or weakened.

## Remaining limitations

1. **No production measurement** (09): the before/after numbers are local. Production gains depend
   on Atlas RTT and data size.
2. **New finding, not fixed (needs your decision):** `GET /api/orders/:id` **without any token**
   returns the full order, with the customer's name, phone and email populated. The guest check in
   `assertCanViewOrder` is deliberately "soft" (enforced only when a guest token is sent). Order IDs
   are ObjectIds: hard to guess, but not secret (they appear in URLs, and until Phase 1 every socket
   received them). Tightening it could break customer-app flows (e.g. opening an order page after
   the PhonePe redirect without a login), so it needs a product decision. Reported as **OPEN** in 12.
3. **Observation (unchanged behaviour):** the idempotency key is global, so a client replaying
   *another customer's* key gets that customer's order back in the response. Keys are random
   client-generated values, so exploitation needs the key itself. Preserved exactly as required;
   worth scoping by user in a later approved change.
4. The staff-room legacy duplicates (`order-approval-request`, `kot-print`, `bill-print`) are still
   sent (authorized recipients only). Removal is roadmap 3.4, after confirming no old PWA build
   listens.
5. The merchant-transaction fallback lookup (see 1.1) still scans; it's reachable only for unknown
   gateway IDs.
6. Phase 2 items (waiter in-place updates, reconnect fixes, exact kitchen timer) were **not**
   started.
