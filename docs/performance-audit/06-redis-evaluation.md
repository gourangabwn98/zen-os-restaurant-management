# 06 — Redis, Redis adapter and BullMQ evaluation

Brief: "Do not introduce Redis or additional infrastructure without demonstrating its actual
benefit." Verdict: **the benefit is not demonstrated for any of the three at the current or
projected 10× load. Don't add Redis now.** Each section lists the trigger that would change this.

## 1. Load today (measured locally; production scale ESTIMATED from the brief)

* 200 orders/day ≈ 8–25 orders/hour, peaking at a few per minute. The benchmark burst of **20
  simultaneous orders** at 75k history used **20 % of one core**, the event loop stayed
  unblocked (max +11 ms over the Windows floor), and all 20 events reached the admin within
  493 ms. **Most of that time was the B1 collection scan, not capacity.**
* Background ticks at idle: about 2 DB commands/s, < 3 % CPU.
* One Render instance. Socket.IO's in-memory adapter is correct for one process.

## 2. Redis cache

| Candidate | Would Redis help? | Better option |
|---|---|---|
| Dashboard aggregates (the slowest reads, B2) | It would hide an O(n) scan behind a TTL, and show stale revenue | Fix the queries (03 M3): measured 269 ms → ESTIMATE < 40 ms with no cache |
| `RestaurantProfile.findOne()` (read on most requests) | saves 1 round trip | **In-process** memo with a short TTL (e.g. 5 s) and invalidation on profile save. One instance means no shared cache is needed. Must keep "admin edits apply without redeploy", which the TTL guarantees |
| Menu (`GET /menu`, 7 ms, 2.4 KB gzip) | small gain; must respect schedules and sold-out restore (computed per request by clock) | Not worth it. Optional short `Cache-Control: max-age=15` after a product decision |
| Auth user lookup per request | saves 1 RTT | In-process only if the RTT is high (B3). Revocation must stay immediate |

**Conclusion.** Every cacheable read is either already cheap, or expensive only because of a
fixable query. Redis would add a network hop, a failure mode (Redis down = ?), an invalidation
problem and a monthly cost, for no measured gain.

## 3. Redis Socket.IO adapter

* **Needed only when there is more than one backend instance.** With two instances, an emit on A
  doesn't reach sockets connected to B, so orders would silently go missing on some screens.
* **Other single-instance assumptions** that would also break with a second instance, and would
  need fixing at the same time: the in-memory rate limiter (`middleware/rateLimit.js`),
  `disconnectLocalSessions` (iterates local sockets only), and `getRoomConnectionCount` (local
  only). The background ticks are already multi-instance safe (atomic claims).
* **Trigger to revisit:** sustained CPU above 60 % on one instance at peak, a need for zero-downtime
  deploys with two live instances, or more than ~5,000 concurrent sockets. None is plausible at
  200–2,000 orders/day.

## 4. BullMQ (Redis-backed jobs)

| Existing background work | Today | Needs a queue? |
|---|---|---|
| Auto-send to kitchen | 15 s tick, atomic conditional write | No. SK5 (precise `setTimeout` + tick fallback) removes the latency without infrastructure |
| Pay-first expiry, payment reconciliation | ticks with atomic claims and back-off (`nextCheckAt`) | No. Already durable (state lives in MongoDB) and idempotent |
| Print jobs | `KOTJob`/`BillPrintJob` collections + print-service reconcile | No. Already a durable queue in MongoDB, with the unique-index idempotency CLAUDE.md requires |
| Offer push notifications | claimed atomically from `NotificationLog` | No |
| WhatsApp bill / SMS sends | inline calls | Only if provider latency starts delaying responses. A MongoDB-backed job row + the existing tick pattern would be the consistent choice |

**Conclusion.** The codebase already has a durable "job collection + atomic claim + tick"
pattern. BullMQ would be a second job system with a second store. Not recommended.

## 5. Trigger list (re-evaluate when any becomes true)

1. More than one backend instance is required, so add the Redis adapter, and fix the in-memory
   rate limiter and socket helpers in the same change.
2. p95 of any hot endpoint stays above its target **after** the query fixes (07), with the cause
   shown to be repeated identical reads.
3. Peak traffic above ≈ 50 orders/minute sustained (≈ 100× today).
