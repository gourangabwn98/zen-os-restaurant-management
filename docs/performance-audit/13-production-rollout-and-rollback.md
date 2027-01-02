# 13 — Phase 1: production rollout and rollback

> **Updated by the security hardening step (14–16):** the index is **no longer declared in the
> schema**, so a deploy can't build it (it is a manual index, `config/manualIndexes.js`;
> procedure in 16). The combined, current deployment sequence and checklist is
> **15-pre-production-checklist.md**. §3 below is kept for history.

**Nothing has been deployed, committed, pushed, or created in production.** This is the plan for
the owner to run after approving Phase 1.

## 1. What ships

| # | Change | Files | Needs a DB change? |
|---|---|---|---|
| 1.1 | duplicate-order lookup uses the existing partial index | `restaurant-server/services/orderService.js` | no |
| 1.2 | legacy tenant-room broadcasts removed | `restaurant-server/sockets/socket.js` | no |
| 1.3 | `GET /api/admin/dashboard/counts` + admin sidebar uses it | `restaurant-server/controllers/adminController.js`, `restaurant-server/routes/adminRoutes.js`, `admin/src/services/adminService.js`, `admin/src/pages/admin/AdminLayout.jsx` | no |
| 1.4 | index **declaration** `{ user: 1, createdAt: -1 }` | `restaurant-server/config/getModels.js` | **yes: see §3, build it first** |
| 1.5 | deactivated accounts refused at socket handshake; their live sockets closed on deactivation | `restaurant-server/sockets/socket.js`, `restaurant-server/controllers/employeeController.js` | no |
| 1.6 | `/api/test-whatsapp/:phone` admin-only, validated, rate-limited | `restaurant-server/server.js` | no |

## 2. Deployment order

1. **Build the index by hand first** (§3), in a quiet hour, and confirm it is `READY`.
2. **Deploy the backend** (`restaurant-server`). Backward compatible with the current frontends:
   * the new `/dashboard/counts` route is additive; the old `/dashboard` is unchanged;
   * the removed events (`new-order`, `order-status-updated`, `order-rejected`) have no listener
     in any app in this repo (admin, waiter, kitchen, customer, delivery-app, print-service).
3. Smoke test (§4).
4. **Deploy the admin app.** Old admin builds keep working against the new backend (they just
   keep calling the full dashboard). Staff get the new build when they tap "Reload" (PWA
   `registerType: "prompt"`).
5. No other frontend (waiter, kitchen, customer, delivery) and no print-service change is needed.

## 3. MongoDB index (owner approval required, not executed)

**Definition:** `{ user: 1, createdAt: -1 }` on `orders`, name `user_1_createdAt_-1`.

**Important, Mongoose `autoIndex`:** `config/db.js` doesn't disable `autoIndex`, so **on the first
start after deploying 1.4, Mongoose itself calls `createIndex` for this declaration** if the index
doesn't exist yet. Building it by hand *before* the deploy (step 1 above) turns that call into a
no-op and keeps the build under your control. If you'd rather not build it at all yet, don't deploy
the `getModels.js` line (it is a single line and can be held back); everything else in Phase 1
works without it.

Create (Atlas → Data Explorer, or `mongosh` against the cluster):
```js
db.orders.createIndex({ user: 1, createdAt: -1 }, { name: "user_1_createdAt_-1" })
// then check:
db.orders.getIndexes().filter(i => i.name === "user_1_createdAt_-1")
```
Since MongoDB 4.2 index builds hold an exclusive lock only briefly at the start and end; reads and
writes continue during the build. Expected duration at this data size is seconds ([ESTIMATE]).

Verify it is used (read-only):
```js
db.orders.find({ user: ObjectId("<any customer id>") }).sort({ createdAt: -1 }).limit(20).explain("executionStats").queryPlanner.winningPlan
// expect IXSCAN on user_1_createdAt_-1
```

Overhead ([ESTIMATE]): one extra index entry per order insert (ObjectId + date ≈ 40–50 bytes
with index overhead), so ≈ 3–4 MB per 75k orders. One extra index update per order insert; `user`
and `createdAt` never change after creation, so status changes don't touch it.

Rollback:
```js
db.orders.dropIndex("user_1_createdAt_-1")
```
and remove the declaration line from `config/getModels.js`; otherwise the next start recreates it.
Dropping it returns "my orders" to the previous (slower, correct) plan. No data changes.

## 4. Smoke test after the backend deploy (production, normal usage only, no load testing)

| Check | Expected |
|---|---|
| `GET /api/health` | `commit` = the deployed SHA |
| Place one real customer order (or a staff test order on a test table) | appears on admin and waiter at once; after the window, on the kitchen board + KOT prints |
| Admin sidebar badge | goes up when the order is placed, down when it completes |
| Customer order page | status updates live (order room, unchanged) |
| `GET /api/test-whatsapp/9xxxxxxxxx` without a token | 401 |
| Deactivate a test waiter in Admin → Employees | that waiter's open app drops its live connection and can't reconnect |
| Render logs | no new errors; no `Socket emit failed` lines |

## 5. Rollback

Each change is independent and code-only (except the index, §3).

| Change | Rollback | Side effects of rolling back |
|---|---|---|
| all backend | Render → Deploys → **"Rollback"** to the previous deploy (or redeploy the previous commit) | none: no data or schema written by Phase 1 |
| 1.3 admin app | redeploy the previous admin build. The old build calls `/dashboard`, which still exists | none |
| 1.4 index | §3 rollback commands | "my orders" slower again |
| 1.2 only | restore the three `emit(rooms.tenant(...))` lines | **re-opens the PII exposure**, so only do it if a client that depends on them is discovered |

Stop criteria during rollout: any failed order placement, a missing KOT, or the kitchen board not
updating. In that case roll back the backend first, then investigate.

## 6. Monitoring after rollout

* Atlas → Performance Advisor: the `idempotencyKey` COLLSCAN and the dashboard `$group` should
  disappear from the slow-query list within a day of normal traffic.
* Atlas → Metrics: "Query Targeting: Scanned Objects / Returned" should drop.
* Render → Metrics: CPU and response time of `POST /api/orders` and `GET /api/admin/dashboard*`.
