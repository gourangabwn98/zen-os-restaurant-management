# 01 — Current architecture (performance view)

Audit date: 2027-01-02 · Branch: `deploy/admin-restaurant-printer-routes` @ `7bc62e3`
Scope: read-only. No source file, index, database or environment variable was changed.
Measurements are in [08-performance-benchmark.md](08-performance-benchmark.md).

## 1. Runtime topology

```
 Customer PWA ─┐  REST (axios) + Socket.IO (guest or customer JWT)
 Waiter PWA   ─┤  REST + Socket.IO (staff room)
 Admin PWA    ─┼──► Render web service: ONE Node process (server.js)
 Kitchen PWA  ─┤      Express 5  ── compression(gzip) ── JSON 10 MB ── sanitizeInput
 Print-service ┘      Socket.IO 4 (in-memory adapter, no Redis)
 (printerKey)         6 setInterval background ticks
                              │  one Mongoose connection (pool default: max 100)
                              ▼
                       MongoDB Atlas (one database, MONGO_URI)
```

* **One backend process, one database.** Single-restaurant mode (CLAUDE.md rule 1). Nothing in
  this audit proposes changing that.
* **No cache layer, no queue, no Redis.** Every read goes to MongoDB, and Socket.IO uses its
  default in-memory adapter.
* **Background ticks** (server.js), each runs in the web process:

  | Tick | Interval | Work per tick when idle (measured) |
  |---|---|---|
  | Scheduled offers | 30 s | 1 `findAndModify` + `update` on `notificationlogs` |
  | Auto-send to kitchen | 15 s | 1 indexed `find` on orders |
  | Pay-first | 60 s | 1–2 indexed `find`s |
  | Payment reconciliation | 60 s (V1) / 10 s (V2) | indexed `find` on paymentattempts |
  | Delivery | 5 s | 5–6 small finds + 1 aggregate |
  | Category ordering reset | periodic | profile read |

  Measured idle load: **28 DB commands per 15 s (≈ 2/s), 2.8 % of one CPU core**. Cheap.

## 2. Request path (every authenticated call)

`protect` → `attachDb` (cached connection; `getModels` builds the model map) → `User.findById`
(hydrated, not `lean`) → `checkLocalToken` (no DB work in cloud mode) → route RBAC →
`requireWaiterOnDuty` (one extra `AttendanceSession.findOne` for waiters) → controller → service.

So every authenticated request costs **1 mandatory DB round trip before the handler runs**, and
2 for a waiter on write routes. Over a cross-region link that is the single largest fixed cost.

## 3. Order lifecycle: what runs and what gets emitted

| Step | Endpoint | Service | DB work (measured) | Socket emits |
|---|---|---|---|---|
| Customer places order | `POST /api/orders` | `placeOrderTx` | 17 commands, **12 sequential round trips** | `order:new` + `order-approval-request` → staff |
| Staff accepts | `PATCH /api/orders/:id/confirm` | `confirmOrderTx` (→ `sendToKitchenTx` when the edit window is 0) | 11 commands, **11 sequential**, 1 transaction | `order:confirmed` → staff + order room; **`new-order` (full doc) → tenant room = everyone** |
| Edit window expires | 15 s tick | `autoSendDueOrders` → `sendToKitchenTx` | transaction: status + stock + KOT | `kot:created` (staff / kitchen-safe / printers) + `order:status_changed` ×3 rooms + **`order-status-updated` (full doc) → tenant room** |
| Chef: Ready | `PATCH /api/kitchen/orders/:id/status` | `transitionOrderStatusTx` | 4 sequential | staff, order, kitchen(safe), **tenant (full doc)** |
| Waiter: Served | `PUT /api/admin/orders/:id/status` | `transitionOrderStatusTx` | ~4–5 sequential | same as above |

Emits happen **after** the write commits and **before** the HTTP response is sent. Measured: the
admin socket receives `order:new` about 0.7 ms *before* the placing client gets its `201`.

## 4. Socket.IO rooms (as actually implemented)

`sockets/socket.js`:

| Room | Joined by | Notes |
|---|---|---|
| `tenant:{key}` | **every socket**, including unauthenticated guests, chefs, riders and the print-service | carries three legacy events with the **full order document** (see 04) |
| `tenant:{key}:staff` | admin, manager, waiter | full order docs (by design) |
| `tenant:{key}:kitchen` | **chef only** (CLAUDE.md says admin + chef; admin gets the same data via staff) | PII-stripped |
| `tenant:{key}:printers` | print-service (printerKey) or staff via `register-printer` | |
| `tenant:{key}:order:{id}` | owner / valid guest token / any staff | |
| `tenant:{key}:user:{id}` | each staff member and rider | |

* No `connectionStateRecovery`, so missed events are **not** replayed. Apps recover by refetching
  on `connect` (`admin/src/hooks/useLiveOrders.js`, kitchen `backfill`).
* No `connect_error` handler in any frontend, so an expired JWT leaves a socket silently retrying
  forever.
* Handshake in cloud mode never checks `User.status === "Inactive"` (only LOCAL mode does).

## 5. Frontend data flow per app

| App | Initial load | On an order event | Polling |
|---|---|---|---|
| **Admin** `OrdersPage` | `GET /admin/orders?scope=live&limit=3000` (361 KB raw / 28 KB gzip at 10k orders) | applies the event payload in place (`upsertOrder`), no refetch | only while the socket is down (30 s) |
| **Admin** `AdminLayout` (sidebar badges) | `GET /admin/dashboard` + profile | **refetches the whole dashboard** (debounced 800 ms), i.e. an all-orders scan per event | — |
| **Waiter** `OrdersPage` | `GET /admin/orders?limit=100` (270 KB raw / 21 KB gzip) | **refetches all 100 orders** (debounced 300 ms) | **every 30 s regardless of socket**, plus on focus/visibility |
| **Waiter** `TablesPage`, `OrderDetailPage` | own loads | refetch | 30 s each |
| **Kitchen** board | `GET /kitchen/orders` (3 KB) | upserts `order:status_changed` in place; `kot:created` triggers a full `backfill()` | none |
| **Customer** | menu + order page | order room events | menu refresh on an interval; delivery card 30 s |

The customer app opens a socket on the **menu page** (`useMenu.js`, for `menu:updated`), so every
browsing customer sits in the tenant room.

## 6. What is already done well (keep it)

These were verified and should not be reworked:

* `placeOrderTx` already batches its independent reads (`Promise.all`), and pricing runs alongside
  the AC-room lookups.
* The idempotency key is a partial unique index, there is an atomic order counter, and state
  changes go through conditional `findOneAndUpdate` (no check-then-save).
* The admin order list was already moved to server-side filtering and pagination plus `lean()` and
  projection of `payment.raw` (it used to fetch 10,000 orders).
* The admin `OrdersPage` applies socket payloads in place instead of refetching.
* The dashboard already dropped its old `$unwind` and sequential queries.
* gzip compression is on. Measured ratio on order lists: about 12:1.
* Kitchen payloads are PII-stripped and small (3 KB).
* Every background tick is claim-safe across instances.
