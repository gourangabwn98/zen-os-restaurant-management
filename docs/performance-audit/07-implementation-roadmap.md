# 07 — Implementation roadmap

> **Status (2027-01-02):** Step 0 done as far as repo access allows (09: production facts still
> needed from the owner). **Phase 1 implemented locally** (10–13): not committed, not deployed,
> awaiting owner approval. Pre-production security hardening done locally (14–16). Phases 2–4 not started.

When this roadmap was written, nothing in it had been implemented. Each step is independent, small and reversible, and
has a measurable acceptance criterion from [08](08-performance-benchmark.md). "Expected" figures
are ESTIMATES derived from the local measurements; each step's real result must be re-measured.

Priority = user-visible latency gain × (1 / risk). Data-protection items that come for free go
first.

## Step 0 — Measure production (read-only, no code change)

| What | How | Why |
|---|---|---|
| Render region, plan (does it sleep?), instance size | Render dashboard | cold starts; CPU headroom |
| Atlas region and tier | Atlas UI | **RTT multiplies 12 round trips per order** (08 §7); M0 storage cap (03 §4) |
| Render → Atlas RTT | from a Render shell: `node -e` running `db.admin().ping()` 20× and printing p50/p95 | decides whether co-location beats code work |
| Slow queries and index use | Atlas → Performance Advisor, Query Profiler (read-only) | confirms B1/B2/B5 on real data; compare real indexes with `getModels.js` |
| Real order count and average size | Atlas collection stats | calibrates the 10k/75k projections |

**Decision point:** if RTT is above 10 ms, co-locating Render and Atlas in the same region
(a config move, scheduled in a quiet hour) is the single biggest improvement available.

## Phase 1 — Quick wins (backend only, low risk)

| Step | Item | Files | Expected (ESTIMATE) | Acceptance (bench) |
|---|---|---|---|---|
| 1.1 | **B1/M1** idempotency and merchant-txn lookups use the partial index | `services/orderService.js`, `services/paymentService.js` | `POST /orders` 172 → ≈ 30 ms at 75k; burst 463 → ≈ 170 ms; flat with growth | placeOrder p50 < 50 ms at 75k; explain = IXSCAN |
| 1.2 | **SK1/S1** delete the tenant-room legacy broadcasts (`new-order`, `order-status-updated`, `order-rejected`) | `sockets/socket.js` | closes the guest/chef PII exposure; −4 events × every browsing customer per order | guest socket receives 0 order events; chef receives no `guestPhone` |
| 1.3 | **B2/M3/RE1** cheap live-order badge counts; dashboard stops scanning history per event | `controllers/adminController.js`, `admin/.../AdminLayout.jsx`, `adminService.js` | badge 269 → < 5 ms; dashboard ≈ 40 ms | dashboard p50 < 50 ms at 75k |
| 1.4 | **M2** index `{ user: 1, createdAt: -1 }` (**created by hand on Atlas with your approval**) plus `.lean()` on my-orders | `config/getModels.js`, `controllers/orderController.js` | my-orders 91 → < 5 ms | explain IXSCAN, docsExamined == nReturned |
| 1.5 | **S2** refuse Inactive users at the socket handshake (cloud too); **S3** protect or remove `/api/test-whatsapp` | `sockets/socket.js`, `server.js` | security | socket test; 401 on the route |

## Phase 2 — Real-time correctness and waiter speed

| Step | Item | Files | Expected | Acceptance |
|---|---|---|---|---|
| 2.1 | **B4/RE2** waiter lists apply events in place; no blind 30 s polling; the waiter list skips `countDocuments` | waiter `OrdersPage`/`TablesPage`/`OrderDetailPage`, `adminController.getAllOrders` | waiter sees changes at socket latency instead of +300 ms + HTTP; −95 % list requests | 2-device test; request count per lifecycle ≤ 1 |
| 2.2 | **SK3/RE3** `updatedAt` freshness guard on every upsert/merge | admin `OrdersPage`, kitchen board, waiter list | no stale status flashes | unit test: an older payload never overwrites a newer one |
| 2.3 | **R2/RE8** customer re-joins the order room and refetches on reconnect | `customer/src/services/socketService.js` | customer status never goes silently stale | airplane-mode test on the order page |
| 2.4 | **R3/RE4** kitchen alerts for KOTs that arrived while offline | `kitchen/.../KitchenBoardPage.jsx` | no silent new tickets | offline-then-online test: sound plays once |
| 2.5 | **R6** `connect_error` handling (auth → login; otherwise an offline banner) | 4 × `socketService.js` + layouts | no silently dead feeds | expired-token test |
| 2.6 | **SK5** precise timer at `autoPrepareAt` (the tick stays as fallback) | `services/orderService.js` / `server.js` | KOT 0–15 s → ≈ 0 s after the window | timer + tick race → exactly one KOT |

## Phase 3 — Round trips, payloads, connections

| Step | Item | Files | Notes |
|---|---|---|---|
| 3.1 | **B3** counter fast path; `priceItems` `$in`; reuse the loaded doc for `previousStatus` | `utils/orderNumber.js`, `utils/pricing.js`, `adminController.updateOrderStatus` | −2–4 round trips per action; value ∝ RTT from Step 0 |
| 3.2 | **M7** single-flight connection, no pool multiplication; `minPoolSize` | `config/db.js` | replica-set step-down test |
| 3.3 | **SK2** slim staff-room payloads (after a field audit of all consumers) | `sockets/socket.js` + consumers | −50–70 % bytes per event (ESTIMATE) |
| 3.4 | remove the staff-room legacy duplicates (`order-approval-request`, `kot-print`, `bill-print`) one release after 1.2 | `sockets/socket.js` | only after confirming no old PWA build still listens |
| 3.5 | **M4/M5** bounded summary, prefix search, paginated invoices | `adminController.js`, admin `OrdersPage` | **needs your UX decision** (below) |

## Phase 4 — Only if profiling or measurement justifies it

* RE5 kitchen minute-resolution clock / `React.memo(KitchenTicket)`; RE6 admin `OrdersPage` row
  memoization. Profile on the real device first (05 §3).
* In-process `RestaurantProfile` memo (5 s TTL plus invalidation on save), only if Step 0 shows a
  high RTT.
* Optional `connectionStateRecovery` as a complement to refetch-on-reconnect.

## Explicitly not planned

Redis cache, Redis adapter, BullMQ (06); list virtualization (05 RE7); a second backend or
database (CLAUDE.md); any data migration; any payment-flow change.

---

## Reliability and data-integrity guarantees: test plan

Every change must keep the existing suite green (`for f in test/*.test.js; do node "$f"; done`,
`npm test` in print-service, `npm run build` for each frontend touched). On top of that:

| Guarantee | How it is ensured today | Test that must pass after each step |
|---|---|---|
| **No lost orders** | order persisted before any emit; apps rebuild from REST on reconnect | bench: order placed while a socket is down appears after reconnect (admin, waiter, kitchen, **customer**, the last one new with 2.3) |
| **No duplicate orders** | partial unique `idempotencyKey` + replay handling | `placeOrderIdempotency.test.js`; new: 20 parallel posts with the same key → 1 order, 19 replays (after 1.1) |
| **No duplicate payment processing** | `applyPhonePeResult` atomic conditional update; final states | `paymentReconciliation`, `phonePeWebhook`, `payFirst` tests. **No payment file changes except the 1.1 lookup shape** |
| **No unauthorized room subscriptions** | handshake roles; `join-order` ownership/guest-token check | new socket test: guest, chef and rider receive no staff-room or other-order events; a chef payload has no PII (1.2) |
| **No incorrect status transitions** | `TRANSITION_ROLES` + conditional writes | `orderLogic`, `chefPermissions`, `editWindow` tests unchanged |
| **MongoDB is the source of truth** | every screen re-reads REST; sockets only notify | no step stores state only in a socket or cache. Reviewed in code review |
| **Reconnection recovers missed updates** | refetch on `connect` | 2.3 / 2.4 / 2.5 tests |
| **Concurrent status changes are safe** | conditional `findOneAndUpdate` per transition; one transaction for kitchen send | new replica-set test: admin and chef change the same order simultaneously → exactly one wins, the other gets 409, history has one entry; timer + tick race → one KOT (2.6) |

## Open questions (your decision)

1. **`stats.totalRevenue` / per-status revenue in `/admin/dashboard`.** No app in this repo reads
   them. Is anything outside the repo (reports, scripts, a BI tool) using the endpoint? If not, they
   can be dropped from the per-event path.
2. **Orders → All summary with no date range.** Today it means "all-time billed". Keep all-time
   (computed lazily), or default to the visible date range?
3. **Search.** Is prefix-only matching for order numbers and phone numbers acceptable, with name
   search limited to the chosen date range?
4. **Index creation in production (1.4).** Approve a manual Atlas index build for
   `{ user: 1, createdAt: -1 }`, and say when.
5. **Step 0 access.** Can you share (or run) the Render↔Atlas RTT check and the Atlas tier and
   regions?
