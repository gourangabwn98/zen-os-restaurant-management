# 08 — Performance benchmark (measured)

**Everything in this file was measured locally, on synthetic data.** Nothing here was measured
against production (Render / MongoDB Atlas), and no production number is claimed. Wherever a
production figure is *estimated*, it is labelled **ESTIMATE** and the formula is given.

## 1. Method

| Item | Value |
|---|---|
| Machine | AMD Ryzen 5 5600H (6C/12T), 5.9 GB RAM, Windows 11, NVMe |
| Node | v26.13.1 (production Node version on Render: not recorded in the repo) |
| MongoDB | 7.0.24, single-node replica set (mongodb-memory-server), WiredTiger, **loopback (≈0 ms RTT)** |
| Server | the real, unmodified `restaurant-server/server.js`, `NODE_ENV=production`, all background ticks running |
| Instrumentation | a `--import` preload (outside the repo): MongoDB command monitoring (every command's duration and overlap), `monitorEventLoopDelay`, `process.cpuUsage`, `memoryUsage` |
| Clients | real `socket.io-client` sockets: 1 admin, 1 waiter, 1 chef and 20 unauthenticated guests (like customers on the menu page) |
| Data | 2,000 customers, 25 tables, 120 menu items. **10,000** and **75,000** historic orders (≈ 50 days and ≈ 1 year at 200/day), avg 2.2 KB each (real schema shape: items, statusHistory ×6, stockDeductions), plus 135 of today's orders (15 still live) |
| Samples | reads: 40 requests each, first 5 dropped (warm-up). Lifecycle: 30 full orders, first 2 dropped |
| Isolation | `cwd` outside the repo, so the repo `.env` (production `MONGO_URI`, gateway keys) was never loaded; a throwaway locally generated Firebase key; the database URI was refused unless it was `127.0.0.1` |

Harness: `bench.mjs`, `preload.mjs` and `explain-idem.mjs` (kept in the session scratchpad; they
can be added under `docs/performance-audit/harness/` on approval). Raw results: `results-10k.json`
and `results-75k.json`.

> **Reading the latencies.** Loopback MongoDB has ≈0 ms network RTT. Production adds
> *(sequential DB round trips × Atlas RTT)* to every request, plus *client ↔ Render* network
> time. So **the local numbers measure server and query cost only**, which is exactly what
> changes with data growth and with code fixes. §6 turns them into production estimates.

> **Event-loop numbers on Windows** sit at a ≈15.6 ms floor. That is Windows timer granularity,
> not load. Look at **max and p99 above that floor**.

## 2. API latency (ms, server-side, loopback DB)

| Endpoint (who calls it) | 10k p50 / p95 / p99 | **75k p50 / p95 / p99** | DB cmds | Sequential DB round trips | Body raw → gzip |
|---|---|---|---|---|---|
| `GET /admin/dashboard` (admin layout, **every order event**) | 37 / 46 / 48 | **269 / 344 / 350** | 12 | 3 | 0.8 KB (not compressed, < 1 KB) |
| `GET /admin/orders?page=1&summary=1` (Orders → All, default view) | 37 / 56 / 59 | **305 / 428 / 463** | 5 | 2 | 54 KB → 5 KB |
| `GET /admin/orders?search=…` | 22 / 27 / 28 | **129 / 198 / 223** | 4 | 2 | 53 KB → 5 KB |
| `GET /admin/orders?limit=100` (waiter, **every order event + every 30 s**) | 22 / 24 / 27 | **82 / 128 / 136** | 4 | 2 | 269 KB → 22 KB |
| `GET /orders/my` (customer) | 21 / 24 / 25 | **91 / 135 / 140** | 2 | 2 | 73 KB → 4.5 KB |
| `GET /admin/orders?scope=live` (admin Orders first load / reconnect) | 24 / 31 / 31 | 22 / 30 / 38 | 6 | 5 | **362 KB → 29 KB** |
| `GET /kitchen/orders` | 3.6 / 5.3 / 5.5 | 3.6 / 5.9 / 6.0 | 2 | 2 | 3.4 KB → 0.6 KB |
| `GET /menu` | 7.0 / 11.7 / 11.9 | 7.4 / 9.5 / 12.2 | 9 | 3 | 84 KB → 2.4 KB |
| `POST /orders/quote` | 4.2 / 5.5 / 5.5 | 6.3 / 9.1 / 9.6 | 6 | 4 | 0.35 KB |
| `GET /admin/restaurant/profile` | 1.4 / 2.2 / 5.7 | 1.5 / 2.3 / 3.2 | 1 | 1 | 1.4 KB → 0.7 KB |

No response sets `Cache-Control`. Express's default weak `ETag` is present, but the server still
runs the full handler before it can answer 304.

## 3. Order lifecycle (30 orders each)

### HTTP time (ms)

| Step | 10k p50 / p95 / p99 | **75k p50 / p95 / p99** | DB cmds | Sequential round trips |
|---|---|---|---|---|
| Customer `POST /orders` (dine-in, QR, 3 lines) | 33 / 36 / 38 | **172 / 191 / 191** | 17 | **12** |
| Waiter accept → kitchen (0-min window; transaction, stock, KOT) | 19 / 22 / 23 | 34 / 51 / 52 | 11 | **11** |
| Chef → READY | 8.8 / 11.3 / 13.1 | 13 / 26 / 34 | — | 4 |
| Waiter → DELIVERED | 9.8 / 11.5 / 11.6 | 16 / 31 / 31 | — | — |

### Socket delivery (ms, from the moment the triggering request was sent)

| Path | 10k p50 / p95 / p99 | 75k p50 / p95 / p99 |
|---|---|---|
| Customer order → admin `order:new` | 33 / 36 / 38 | 172 / 190 / 190 |
| Customer order → waiter `order:new` | 33 / 36 / 38 | 172 / 190 / 191 |
| Waiter accept → chef `kot:created` | 18 / 22 / 22 | 33 / 49 / 51 |
| Waiter accept → admin `order:status_changed` | 18 / 21 / 22 | 32 / 49 / 50 |
| Chef READY → admin / waiter | 7.2 / 9.3 / 11 | 11.5 / 24.5 / 31 |
| Waiter DELIVERED → admin | 7.8 / 9.1 / 9.2 | 13 / 28 / 29 |

**Socket transport itself is not a bottleneck.** The event reaches the admin **0.6–0.8 ms before**
the HTTP response reaches the caller (p50 −0.76 ms). All event latency is request-processing time.
Delivery was 100 %: every expected event arrived, with no duplicates of the same event name on a
socket.

**Growth from 10k to 75k orders:** placing an order got **5.2× slower** (33 → 172 ms), and 20
simultaneous orders got 2.6× slower (p50 176 → 463 ms). Root cause, measured: the idempotency
lookup does a collection scan (§5, and 02 §B1).

### Kitchen delivery in production: the edit window

By design, staff orders and accepted customer orders reach the kitchen at `autoPrepareAt`
(`editWindowMinutes`, default 3 min). The `autoSendDueOrders` tick runs every **15 s**, so after
the window the KOT fires **0–15 s late (mean ≈ 7.5 s)**. This comes from the code (interval
arithmetic); it was not measured with a stopwatch. The benchmark used a 0-minute window to
isolate processing time.

## 4. Fan-out per order lifecycle (measured, one order, place → served)

| Receiver | Events | Bytes |
|---|---|---|
| admin socket | 12 | 30.0 KB |
| waiter socket | 12 | 30.0 KB |
| chef socket | 8 | 13.9 KB (includes the legacy tenant-room `new-order` / `order-status-updated`) |
| **each unauthenticated guest socket** | **4** (`new-order`, `order-status-updated` ×3) | **11.8 KB, containing the customer's phone number and full `statusHistory`** |

Every staff socket gets duplicate legacy events (`order-approval-request`, `kot-print`), and the
tenant room gets legacy events (`new-order`, `order-status-updated`, `order-rejected`). **No
frontend or print-service listens to any of them** (repo-wide grep).

## 5. Query plans (75k orders, `explain("executionStats")`)

| Query (where it runs) | Plan | Docs examined → returned | ms |
|---|---|---|---|
| **Idempotency lookup** `findOne({idempotencyKey})` (every `POST /orders`), 60k-doc test | **COLLSCAN** (partial index not used) | **60,000 → 0** | 33 (tiny docs) |
| same, rewritten `{ $eq: key, $type: "string" }` | IXSCAN `idempotencyKey_str_unique` | 0 → 0 | 0 |
| Dashboard all-time revenue (PAID, ≠CANCELLED) | IXSCAN status + FETCH | 70,767 → 70,701 | 267 |
| Dashboard `ordersByStatus` (`$group` over everything) | **COLLSCAN** | 75,186 → 75,186 | 143 |
| Orders "All" summary (COMPLETED+PAID, no date) | IXSCAN + FETCH | 70,701 → 70,701 | 255 |
| Customer my orders `{user}` sort createdAt | IXSCAN createdAt, filter | 35,189 → 20 | 71 |
| Live-scope `$or` plus waiter `$ne` | IXSCAN createdAt, filter | 75,186 → 186 | 240 |
| Kitchen board `status $in` | SORT_MERGE of IXSCANs | 12 → 12 | 0 |
| Auto-send, pay-first, delivery ticks | IXSCAN status | ≤ 13 | 0 |
| Dashboard today revenue | IXSCAN status_createdAt | 179 → 113 | 1 |
| TableSession open / AttendanceSession open | IXSCAN (unique partial) | 1 → 1 | 0 |

## 6. Boot, memory, CPU, event loop

| Metric | 10k | 75k |
|---|---|---|
| Spawn → `/api/health` 200 | 1.6 s | 2.3 s |
| First dashboard after boot (cold) | 145 ms | **499 ms** |
| RSS after boot settle (OCR warm-up worker included) | 176 MB | 174 MB |
| RSS idle later | 146 MB | 128 MB |
| Idle CPU, 15 s window, all ticks running | 2.8 % | 0.4 % of one core |
| Idle DB commands / 15 s | 28 | 25 |
| 20 simultaneous orders: HTTP p50 / p99 | 176 / 179 ms | **463 / 489 ms** |
| 20 simultaneous orders: CPU during the burst | 10 % | 20 % |
| 20 simultaneous orders: event-loop max (floor ≈ 15.6) | 27.5 ms | 26.8 ms |

The event loop is **not** blocked. Even the 75k burst stayed within about 11 ms of the Windows
timer floor. There is no synchronous CPU-heavy work on the order path.

**Render cold start:** if the Render plan sleeps on idle (free tier), the first request after
sleep waits for container start plus the 2.3 s boot. The plan type is not in the repo:
**unknown, check the Render dashboard**.

## 7. Production estimates (ESTIMATE, not measured)

`production ≈ local server time + (sequential DB round trips × Atlas RTT) + client↔Render time`

Atlas RTT from Render is unknown. It depends on whether both are in the same cloud region.
Illustration for `POST /orders` (12 sequential round trips) at 75k orders:

| Atlas RTT | Today (172 ms + 12×RTT) | After idempotency fix (≈30 ms + 12×RTT) | After fix + trimming to ≈8 round trips |
|---|---|---|---|
| 2 ms (same region) | ≈ 196 ms | ≈ 54 ms | ≈ 46 ms |
| 10 ms | ≈ 292 ms | ≈ 150 ms | ≈ 110 ms |
| 40 ms (neighbouring region) | ≈ 652 ms | ≈ 510 ms | ≈ 350 ms |
| 150 ms (other continent) | ≈ 1.97 s | ≈ 1.83 s | ≈ 1.23 s |

**This is why step 0 of the roadmap is to measure the real Render↔Atlas RTT.** If it is above
≈10 ms, co-locating the regions beats every code change in this report.

## 8. Reproduce

```
cd <scratchpad>/perf
set MONGOMS_SYSTEM_BINARY=<repo>/restaurant-server/node_modules/.cache/mongodb-memory-server/mongod-x64-win32-7.0.24.exe
node bench.mjs 10000 results-10k.json
node bench.mjs 75000 results-75k.json
node explain-idem.mjs
```

Re-run the same commands after each roadmap step. Each step's acceptance criterion in 07 refers to
a row in this file.
