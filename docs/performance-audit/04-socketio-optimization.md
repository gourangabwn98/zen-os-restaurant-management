# 04 — Socket.IO optimization

## 1. Traced pipeline (measured locally, 75k orders)

```
Customer POST /orders ──► placeOrderTx (12 sequential DB trips, 172 ms) ──► Order inserted
   └► emitNewOrderPendingConfirmation ─► staff room: order:new + order-approval-request(legacy)
        admin receives at +172 ms, waiter at +172 ms, 0.8 ms BEFORE the HTTP 201 returns

Waiter PATCH /confirm ──► confirmOrderTx ─► (window 0) sendToKitchenTx [txn: status+stock+KOT]
   └► emitOrderConfirmed ─► staff, order room, TENANT(new-order, full doc)          (legacy)
   └► emitSentToKitchen  ─► kot:created → staff / kitchen(safe) / printers, kot-print(legacy)
                          ─► order:status_changed → staff / order / kitchen(safe)
                          ─► TENANT: order-status-updated (full doc)                (legacy)
        chef receives kot:created at +33 ms

Chef PATCH READY ──► transitionOrderStatusTx ─► same 4-room fan-out ─► admin/waiter at +11.5 ms
```

**Measured verdict.** Delivery is reliable (every expected event arrived, in order) and the
transport adds < 1 ms. Perceived slowness comes from (a) the request work before the emit (B1,
B3), (b) what clients do *after* the event (admin dashboard refetch B2, waiter list refetch B4,
both debounced by 300–800 ms), and (c) the 0–15 s auto-send tick.

## 2. Recommendations

### SK1 — Remove the legacy tenant-room broadcasts (data protection + fan-out)

* **Current problem.** `emitOrderConfirmed`, `emitOrderStatusChanged` and `emitOrderCancelled` also
  emit `new-order`, `order-status-updated` and `order-rejected` with the **full order document** to
  `tenant:{key}`, which **every socket joins**, including unauthenticated guests, customers on the
  menu page, chefs, riders and the print-service. Measured: an unauthenticated socket received
  11.8 KB per order, **including the customer's phone number** and the statusHistory actor names.
  Three staff-room legacy duplicates (`order-approval-request`, `kot-print`, `bill-print`) double
  the staff traffic.
* **Root cause.** Left over from before room scoping. A repo-wide search finds **no listener**
  in admin, waiter, kitchen, customer, delivery-app or print-service.
* **Proposed solution.** Delete the three tenant-room emits. Delete the three staff-room legacy
  duplicates after confirming no deployed client older than this repo still listens (e.g. an old
  installed PWA version; `registerType: "prompt"` means staff may be on an older build). Safe
  sequence: tenant-room emits first (no legitimate consumer can exist, since guests must never have
  had them), then the staff-room duplicates one release later.
* **Expected benefit.** Closes the PII exposure (S1). Per-order fan-out drops from
  12 + 12 + 8 + 4×(browsing customers) events to about 7 + 7 + 4. With 50 browsing customers that
  is ≈ 590 KB less egress per order (ESTIMATE: 11.8 KB × 50), plus the serialization CPU.
* **Risk.** Low. Removal of unconsumed events; rollback = revert.
* **Files.** `restaurant-server/sockets/socket.js`.
* **Testing.** A socket test (like the benchmark): a guest socket receives **zero** order events
  during a full lifecycle; a chef socket receives no payload containing `guestPhone`/`guestName`;
  admin/waiter/kitchen UIs behave unchanged (the manual flow in 07).

### SK2 — Slim, stable event payloads

* **Current problem.** Staff-room events carry the whole Mongoose document (statusHistory,
  stockDeductions, payment sub-doc), about 2.5 KB per event, serialized separately for each room.
* **Proposed solution.** Build each payload once per emit call with `order.toObject()` (or
  `lean`) and a shared projection: the fields list views render, plus `updatedAt`/`revision` for
  R4. Keep `kitchenSafe` as is. Detail views already refetch by id.
* **Expected benefit.** About 50–70 % fewer bytes per staff event (ESTIMATE, to be measured),
  and one serialization instead of 3–4.
* **Risk.** Medium. Every consumer of `payload.order` must still find the fields it reads. Needs a
  field audit of admin `OrdersPage` / `upsertOrder` consumers, `NotificationBell`, and waiter
  screens, so this is **phase 3, after SK1**.
* **Files.** `sockets/socket.js`, callers passing `order`.

### SK3 — Event freshness guard (no stale overwrite)

* **Current problem.** R4: `upsertOrder` merges any incoming payload; a slower full refetch can
  overwrite a newer event.
* **Proposed solution.** Compare `updatedAt` (it already exists via `timestamps`) and apply only if
  `incoming.updatedAt >= current.updatedAt`. For full refetches, merge per order with the same rule
  instead of replacing the array.
* **Risk.** Low. Pure client logic.
* **Files.** `admin/src/pages/admin/OrdersPage.jsx`, `kitchen/src/pages/KitchenBoardPage.jsx`, the
  waiter list (B4).

### SK4 — Reconnect correctness

| Gap | Fix | Files |
|---|---|---|
| **R2** Customer never re-joins `order:{id}` after a reconnect | on `connect`, re-emit `join-order` for the subscribed orders and refetch the order once | `customer/src/services/socketService.js` |
| **R3** Kitchen backfill doesn't alert for KOTs created while offline | in `backfill()`, alert (sound + toast) for PREPARING orders not previously seen *after the first load* | `kitchen/src/pages/KitchenBoardPage.jsx` |
| **R6** No `connect_error` handling | on an auth error (`Socket auth failed`), route to login or refresh the token; show an "offline" state | all four `socketService.js` + layouts |
| S2 Inactive users can keep a socket in cloud mode | check `user.status === "Inactive"` in the handshake regardless of mode | `sockets/socket.js` |

**Connection state recovery** (`connectionStateRecovery` in Socket.IO 4.6+) would replay missed
events for short disconnects (≤ 2 min by default). It is **not** recommended as the primary
mechanism: it is memory-only (lost on a Render restart or deploy) and doesn't cover longer gaps.
The existing "refetch on reconnect" from MongoDB is the right source of truth. Optional add-on
later.

### SK5 — Precise kitchen hand-off after the edit window

* **Current problem.** `autoSendDueOrders` runs every 15 s, so the KOT fires 0–15 s late (R7).
* **Proposed solution.** When an order gets `autoPrepareAt` (place/confirm), also schedule an
  in-process `setTimeout` for that instant that calls the same `autoSendDueOrders` (or
  `sendToKitchenTx` for that order). The 15 s tick stays as the safety net after restarts, and the
  conditional write keeps it single-fire. **The business rule (3-min window) is unchanged.**
* **Expected benefit.** Kitchen receives the order ≈ at `autoPrepareAt` (mean −7.5 s; ESTIMATE from
  interval arithmetic).
* **Risk.** Low. Idempotent by construction (`status: "CONFIRMED"` filter in `sendToKitchenTx`).
* **Files.** `services/orderService.js` or `server.js` (scheduler hook), controllers that set
  `autoPrepareAt`.
* **Testing.** `test/editWindow.test.js`: timer + tick racing → exactly one KOT.

## 3. Configuration review

| Setting | Today | Recommendation |
|---|---|---|
| Transports (clients) | `["websocket","polling"]` | keep (websocket first, good on Render) |
| `pingInterval` / `pingTimeout` | defaults 25 s / 20 s | keep. A dead socket is detected within ≈45 s; staff apps refetch on reconnect |
| CORS | `*` | out of scope (security review) |
| Adapter | in-memory | keep while there is one instance (see 06) |
| `maxHttpBufferSize` | default 1 MB | keep. No large client payloads |
| Handshake DB work | 1 `User.findById` per connect | fine |

## 4. Is a Redis adapter needed?

**No, not at the current or 10× scale.** See [06-redis-evaluation.md](06-redis-evaluation.md).
One process handled a 20-order simultaneous burst at 20 % of one core with a non-blocked event
loop, at 75k orders. Socket.IO on one Node process comfortably serves thousands of connections.
An adapter only becomes necessary when a **second instance** is added (Render horizontal scaling),
because an emit from instance A doesn't reach sockets on instance B.
