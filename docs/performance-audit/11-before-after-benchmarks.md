# 11 — Phase 1 before / after benchmarks

**[LOCAL] Every number here is a local measurement on synthetic data. None is a production
measurement.** Production adds *sequential DB round trips × Render↔Atlas RTT* (unknown, see 09)
and client network time.

## Environment

| Item | Value |
|---|---|
| Machine | AMD Ryzen 5 5600H (6C/12T), 5.9 GB RAM, Windows 11 |
| Node / MongoDB | v26.13.1 / 7.0.24 single-node replica set (mongodb-memory-server, WiredTiger), loopback ≈0 ms RTT |
| Server | real `restaurant-server/server.js`, `NODE_ENV=production`, background ticks on. **Before** = the unmodified commit `7bc62e3`; **after** = the same tree plus Phase 1 |
| Harness | `docs/performance-audit/benchmarks/bench.mjs` + `preload.mjs` (command monitoring records every DB command with its duration and filter *shape*; no values) |
| Datasets | **10,135** and **75,135** orders (10k / 75k historic at 2.2 KB avg + 135 today, 15 live), 2,000 customers, 25 tables, 120 items |
| Samples | lifecycle: 30 orders (first 2 dropped) → n = 28; reads: 40 (first 5 dropped) → n = 35; sidebar/dashboard refetch: 20 (first 2 dropped) → n = 18; burst: 20 simultaneous orders |
| Run order | before-10k, before-75k, then after-10k, after-75k, each alone on an otherwise idle machine, same harness version |
| Raw data | `benchmarks/results/{before,after}-{10k,75k}.json` |

Values are **p50 / p95 / p99 / mean** in ms unless stated otherwise.

> Run-to-run variance: the first audit (08) measured `POST /orders` at 172 ms p50 at 75k, and
> this session's "before" run measured 90 ms, on the same code and data shape. Machine state differs
> between sessions, so **compare only before vs after within this file**, which used the same
> harness in one session.

## 1. Duplicate-order query (the idempotency lookup, exactly as the server sent it)

| | Filter shape sent by the server | 10k | 75k |
|---|---|---|---|
| Before | `{"idempotencyKey":"string"}` | 10 / 11 / 11 / 10.2 | **67 / 70 / 72 / 67.8** |
| After | `{"idempotencyKey":{"$eq":"string","$type":"string"}}` | 1 / 2 / 2 / 1.1 | **1 / 1 / 1 / 0.9** |

Query plan on the same DB, for a never-seen key (the normal case):

| Shape | 10k | 75k |
|---|---|---|
| plain equality (before) | `LIMIT > COLLSCAN`, **10,186 docs examined / 0 returned**, 11 ms | `LIMIT > COLLSCAN`, **75,186 / 0**, 71 ms |
| `$eq` + `$type` (after) | `LIMIT > FETCH > IXSCAN idempotencyKey_str_unique`, **0 / 0**, 0 ms | same, **0 / 0**, 0 ms |

The cost no longer grows with the order history.

**Duplicate protection (correctness), measured in the same runs:** replaying the same submission
returned 200 with the **same order ID and 0 new orders**, both before and after (replay latency at
75k: 69.5 → 4.7 ms). Concurrency and edge cases are covered by `test/phase1Performance.test.js`
(10 simultaneous same-key submissions → exactly 1 order; keyless, distinct, numeric and global keys).

## 2. Order creation and the "new order" notification

| Metric | 10k before | 10k after | **75k before** | **75k after** |
|---|---|---|---|---|
| `POST /api/orders` HTTP | 32.5 / 37.4 / 37.9 / 32.5 | 24.8 / 28.9 / 29.1 / 25.0 | **90.4 / 93.8 / 94.2 / 90.2** | **25.8 / 33.0 / 33.1 / 26.1** |
| customer order → admin `order:new` | 32.1 / 37.0 / 37.5 / 32.1 | 24.3 / 28.3 / 28.7 / 24.5 | **90.0 / 93.4 / 93.8 / 89.8** | **25.2 / 32.4 / 32.4 / 25.6** |
| customer order → waiter `order:new` | 32.1 / 37.1 / 37.6 / 32.1 | 24.4 / 28.4 / 28.7 / 24.6 | 90.0 / 93.5 / 93.8 / 89.8 | 25.3 / 32.5 / 32.5 / 25.6 |
| 20 simultaneous orders, HTTP | 132.7 / 134.9 / 135.9 / 131.5 | 121.2 / 131.3 / 131.9 / 122.9 | **360.6 / 370.6 / 371.9 / 349.8** | **158.0 / 164.4 / 165.3 / 157.4** |
| DB commands / sequential round trips per order | 17 / 12 | 17 / 12 | 17 / 12 | 17 / 12 |

At 75k, **placing an order is 3.5× faster at p50** and the admin/waiter alert arrives 65 ms sooner
locally. After the fix, 10k and 75k are nearly the same (25 vs 26 ms), so order creation no longer
scales with history. The round-trip count is unchanged: Phase 1 didn't trim round trips (roadmap
3.1), so production RTT still multiplies 12 trips.

## 3. Admin sidebar badge (the call made after every order event)

| Call per order event | 10k | **75k** |
|---|---|---|
| Before: `GET /admin/dashboard` (full dashboard) | 32.8 / 35.7 / 35.7 / 33.0 | **251.2 / 327.3 / 327.3 / 265.3** |
| After: `GET /admin/dashboard/counts` | 2.2 / 5.2 / 5.2 / 2.6 | **3.3 / 4.8 / 4.8 / 3.4** |

| | Before (`/dashboard`) | After (`/dashboard/counts`) |
|---|---|---|
| DB commands | 12 (incl. 5 aggregates) | 8 (1 auth + 6 indexed counts + 1 table count) |
| Sequential round trips | 3 | 2 |
| Order docs read at 75k | all-time revenue FETCH **70,767** + `ordersByStatus` COLLSCAN **75,186** | **0** (every count: `COUNT > COUNT_SCAN status_1_createdAt_-1`, 0 docs examined) |
| Response size | 0.84 KB | 0.18 KB |

**About 75× faster per order event at 75k.** The full dashboard itself is unchanged
(75k: 252 ms p50 after vs 251 before). It now runs only while the Dashboard page is open, instead
of on every event on every page.

## 4. Customer "my orders" (index declared in 1.4; built automatically by the local test DB)

| | 10k | **75k** |
|---|---|---|
| `GET /api/orders/my` before | 21.4 / 23.0 / 23.4 / 21.5 | **94.2 / 96.2 / 98.7 / 94.2** |
| after | 4.6 / 6.1 / 6.3 / 4.8 | **9.7 / 17.9 / 31.1 / 11.0** |
| plan before | IXSCAN `createdAt_-1` + filter: **10,186 docs examined / 6 returned** | **40,748 / 20** |
| plan after | IXSCAN `user_1_createdAt_-1`: **6 / 6** | **20 / 20** |

In production this gain appears **only after the index is built** (13 §3).

## 5. Socket delivery and payload exposure (one full order lifecycle)

| Receiver | Before: events / bytes | After: events / bytes |
|---|---|---|
| admin | 12 / 30.0 KB | **8 / 18.2 KB** |
| waiter | 12 / 30.0 KB | **8 / 18.2 KB** |
| chef | 8 / 13.9 KB (**contained customer phone, name, totals**) | **4 / 2.0 KB** (kitchen-safe only) |
| each unauthenticated guest | 4 / 11.8 KB (**phone, name, statusHistory**) | **0 / 0** |

Delivery latency, unchanged by design (these paths had no scan):

| Path | 75k before | 75k after |
|---|---|---|
| waiter accept → chef `kot:created` | 17.0 / 20.9 / 24.4 / 17.4 | 16.4 / 19.2 / 19.7 / 16.5 |
| chef READY → admin | 7.2 / 8.5 / 9.0 / 7.3 | 7.3 / 8.6 / 8.8 / 7.2 |
| accept (send to kitchen) HTTP | 17.7 / 21.6 / 24.9 / 18.0 | 17.4 / 20.2 / 20.7 / 17.6 |

With 50 customers browsing the menu, the removed broadcasts amount to ≈ 590 KB less socket egress
per order ([ESTIMATE]: 11.8 KB × 50).

## 6. Event loop and CPU during the 20-order burst

| | 10k before / after | 75k before / after |
|---|---|---|
| event-loop delay max (Windows floor ≈ 15.6 ms) | 21.5 / 24.2 ms | 21.1 / 23.0 ms |
| CPU during the burst window (one core) | 7.5 % / 17.0 % | 10.0 % / 14.8 % |

The event loop was unblocked in every run. After the fix, CPU is spread over a shorter window
(the burst finishes in about half the time), so per-second CPU is higher while total work is lower.
This is not a regression signal.

## 7. What did not change (and shouldn't have)

* `POST /orders`: 17 DB commands / 12 sequential round trips (roadmap 3.1 will trim them).
* Full dashboard cost and response (same handler).
* Accept / ready / served latency.
* All-time revenue and `ordersByStatus` plans: still O(n), but now off the per-event path.

## Reproduce

```
cd docs/performance-audit/benchmarks
node bench.mjs 10000 results/after-10k.json
node bench.mjs 75000 results/after-75k.json
node security-verify.mjs results/after-security.json
```

For a "before" run, check out `7bc62e3` into a separate folder and set
`BENCH_SERVER_DIR=<that folder>/restaurant-server` (with its own `node_modules`).
