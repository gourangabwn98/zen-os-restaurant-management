# Redis architecture and integration-readiness assessment

Date: 2027-01-03 · Status: **assessment only, for approval.** No Redis package installed, no
source code changed, no account or instance created, no Render/Vercel/Firebase/PhonePe/MongoDB
setting touched, no production access, nothing committed or deployed.

Labels: **[CODE]** verified in this repository · **[MEASURED-LOCAL]** from the local benchmarks
(`docs/performance-audit/08`, `11`) · **[EXTERNAL]** provider documentation (sources at the end) ·
**[ESTIMATE]**.

---

## 1. Executive summary

1. **Redis is not needed for speed today.** One backend process handled a 20-order simultaneous
   burst at 15–20 % of one CPU core with an unblocked event loop, at 75k orders [MEASURED-LOCAL].
   After Phase 1, the per-event sidebar query costs about 3 ms. Caching would save almost nothing.
2. **Redis becomes necessary the moment there is more than one backend process**, for
   availability, zero-downtime deploys or growth. Then the Socket.IO **adapter** is mandatory;
   without it, live events silently reach only the clients connected to the same instance.
   **A distributed rate limiter** is strongly advised.
3. **Several things break with two instances that Redis doesn't fix, and they must be done
   first:**
   * **Chef and rider logins keep their OTP code in process memory** (`waiterCache`). With two
     instances, "send OTP" and "verify OTP" can land on different processes, and the login fails.
   * **Render's load balancer has no sticky sessions** [EXTERNAL], while every app allows Socket.IO's
     HTTP long-polling fallback, which requires them.
   * The admin wrong-OTP limit and the OTP send throttle are per process, so N instances give N×
     the brute-force allowance and the SMS budget.
4. **This likely already happens today, briefly at every deploy:** Render's zero-downtime
   deploys start the new instance before stopping the old one, so old and new processes
   briefly run side by side (deploy model; not yet measured on this service, verify in staging §7). Events emitted by one
   don't reach sockets on the other. An OTP sent to the old process can't be verified on the new one.
5. **Recommendation:** Render Key Value (Valkey 8), same region as the backend, private network
   only, a paid plan, one instance per deployment with a per-deployment key prefix. Use the
   **Socket.IO Redis Streams adapter** plus a Redis-backed rate limiter **with an in-memory
   fallback**. Redis must never be on the order, payment or login path. **No** Redis caching and
   **no** BullMQ.

---

## 2. Current architecture findings

### 2.1 Instance assumptions [CODE]

| Component | Where | Assumes one process? | What breaks with ≥ 2 instances | Fixed by Redis? |
|---|---|---|---|---|
| Socket.IO adapter | `sockets/socket.js` `new Server(...)`, no adapter → in-memory | yes | every `emit(rooms.X)` reaches only that instance's sockets. An order placed via instance B never notifies an admin connected to A | **yes, adapter** |
| Socket transports | all four apps: `transports: ["websocket", "polling"]`; server default (both) | yes | Render routes each request to a random instance, with no sticky sessions [EXTERNAL]. A client that falls back to long-polling sends its polls to different instances → "Session ID unknown", reconnect loops | **no**: requires WebSocket-only transport [EXTERNAL] |
| Background ticks (6) | `server.js` | partly | every instance runs every tick: N× the polling, but claims are atomic (safe). **Each tick's emits (auto-send KOT, pay-first) reach only the winning instance's sockets** | yes for the emits (adapter); the duplicate polling is optional (lease, §5.8) |
| Deactivation disconnect | `disconnectUserSockets`, `disconnectLocalSessions` iterate `io.sockets.sockets` (local only) | yes | a deactivated waiter connected to another instance keeps the live feed until reconnect | yes: `io.in(room).disconnectSockets()` is cluster-wide with an adapter |
| Room connection count | `getRoomConnectionCount` → `fetchSockets()` | no | works cluster-wide with an adapter (adds a Redis round trip + timeout) | yes |
| LOCAL PIN session expiry | per-socket `setTimeout` in `io.on("connection")` | no | fine: the timer lives with its socket | n/a |
| **Chef / rider SMS OTP** | `controllers/authController.js` `waiterCache` (`/auth/employee/*`, `/auth/waiter/*`); used by **kitchen** and **delivery** apps (admin and waiter apps use Firebase) | **yes** | send on A, verify on B → "OTP expired". Also lost on every restart/deploy | could, but **MongoDB is the better fix** (§4.4) |
| Admin wrong-OTP counter | `adminOtpFails` Map (the OTP itself is on the `User` doc) | yes | 5 tries *per instance*: N× brute-force allowance; reset on restart | could; MongoDB `$inc` on the User doc is simpler |
| OTP send throttle (SMS cost) | `utils/otpGuard.js` `otpSends` Map (30 s gap, 5/h per phone) | yes | N× the SMS allowance per phone; reset on restart | **yes** (or MongoDB) |
| Rate limiter | `middleware/rateLimit.js` (Map); used by `/api/test-whatsapp` and `/api/delivery/*` incl. `byIp(60)` on public tracking | yes | limits multiply by N; reset on deploy. **And, independent of Redis,** `trust proxy` isn't set, so behind Render's proxy `req.ip` is the proxy, and `byIp` puts every customer in one bucket | **yes** for sharing; the `trust proxy` fix is separate |
| PhonePe V2 OAuth token | `services/paymentService.js` `tokenCache` | per process | each instance fetches its own token: harmless, a few extra token calls | not needed (leave payment code alone) |
| Smart-category data | `services/smartCategoryService.js` 5-min cache | per process | instances may differ by up to 5 min on "smart" categories: cosmetic | not needed |
| DB connection cache | `config/db.js` | per process | fine (one pool per process) | n/a |
| Customer order room | customer app joins `order:{id}` once (no re-join after reconnect, Phase 2 R2) | no | unchanged by multi-instance; the 15 s poll recovers | no (Phase 2 fix) |

### 2.2 Event broadcasting [CODE]

All realtime is room-scoped (`tenant`, `staff`, `kitchen`, `printers`, `order:{id}`,
`user:{id}`, `deliveryAdmin`, `track:{id}`). Emits happen after the MongoDB write commits and
are fire-and-forget (`emit()` wraps a try/catch). Clients rebuild from REST on reconnect
(admin/waiter `useLiveOrders`, kitchen `backfill`, print-service `get-queue`). **MongoDB is the
source of truth; sockets only notify.** This is exactly the property that makes a Redis outage
survivable (§6).

Payload sizes per order lifecycle after Phase 1: admin/waiter 8 events / 18 KB, chef 4 / 2 KB
[MEASURED-LOCAL]. Traffic through an adapter at 200 orders/day ≈ 200 × (8+8+4+printer) events
≈ 5k messages/day: trivial for any Redis plan [ESTIMATE].

### 2.3 Dashboard queries (after Phase 1) [MEASURED-LOCAL]

| Call | Frequency | Cost at 75k orders |
|---|---|---|
| `/admin/dashboard/counts` (sidebar) | every order event, every admin tab | 3.3 ms p50, 6 indexed COUNT_SCANs, 0 docs read |
| `/admin/dashboard` (full) | only while the Dashboard page is open | 252 ms p50 (all-time aggregates, O(n)) |
| `/menu` | customer page loads | 7 ms, 2.4 KB gzip |

---

## 3. Redis use cases and justification

| Use case | Justified? | Measurable value | Condition |
|---|---|---|---|
| **Socket.IO adapter** | **Yes, mandatory with ≥ 2 instances**; optional but useful with 1 (closes the deploy-overlap window) | without it, with 2 instances ≈ 50 % of staff miss any given live event ([ESTIMATE]: random assignment); with it, all instances deliver | enable together with the 2nd instance; staging-test first |
| **Distributed rate limiting** | **Yes with ≥ 2 instances**, especially OTP send throttling (SMS cost) and the WhatsApp/delivery limiters | limits stay exact regardless of instance count or restarts | needs the in-memory fallback (§6) and the `trust proxy` fix |
| **Dashboard / API caching** | **No, not now** | sidebar is already 3 ms; the full dashboard runs only while open; a TTL cache would also show stale revenue | revisit only if the full dashboard becomes a problem *after* the Phase 3 query work |
| `RestaurantProfile` read cache | No Redis | saves 1 DB round trip/request; an in-process TTL (5 s) works per instance. With multiple instances, the TTL bounds staleness; Redis pub/sub invalidation is optional | Phase 4, if Step 0 shows high Atlas RTT |
| **Temporary shared state: OTP codes** | **No Redis: use MongoDB** | login must survive restarts, deploys and instance changes; MongoDB already holds the admin OTP (`User.otp`, `otpExpiry`) | prerequisite for multi-instance (§4.4) |
| Temporary shared state: socket presence / "who's online" | No (not used today) | — | — |
| **Background job queue (BullMQ)** | **No** | jobs already live in MongoDB collections with atomic claims (KOT/Bill jobs, payment attempts, offers, delivery); BullMQ would be a second job system with a second source of truth | — |
| Tick leader lease | Optional; MongoDB lease is enough | avoids N× polling (today ≈ 2 commands/s per instance) | only with ≥ 3 instances |

---

## 4. Recommended architecture

### 4.1 Provider

| Option | Fit | Notes |
|---|---|---|
| **Render Key Value (Valkey 8)**, **recommended** | same platform and region as the backend, **private network** (internal URL, low latency) [EXTERNAL] | Redis-protocol compatible; new instances run Valkey 8 [EXTERNAL]. Internal connections **don't require authentication by default** [EXTERNAL], so keep **external access disabled** and treat the internal URL as a secret anyway. Plans from $0 (free tier, limited); paid plans per the current pricing page [EXTERNAL]. Use a **paid** plan for production |
| Upstash (serverless Redis) | works over TLS/internet | per-command billing. The Streams adapter keeps a blocking read loop and polls → continuous command usage; latency crosses providers. Not recommended for the adapter |
| Redis Cloud / Atlas-adjacent | works | another vendor and network path; adds internet latency from Render; only if Render Key Value is unavailable in the chosen region |

**Region:** Key Value in the **same Render region** as `zen-os-backend`. Atlas should be in the
nearest cloud region too (Step 0 facts still pending: `docs/performance-audit/09`).

### 4.2 Topology

```
            Render load balancer (random per connection, no sticky sessions)
                 │                         │
        restaurant-server #1      restaurant-server #2        (WebSocket-only transport)
           │   │      └───────┬───────────┘   │   │
           │   │   Render Key Value (private network, same region)
           │   │     • Socket.IO Redis Streams adapter  (key: "zen:<deployment>:sio")
           │   │     • rate-limit counters               (key: "zen:<deployment>:rl:…")
           │   └───────────────────────┬──────────────┘
           └──────────────► MongoDB Atlas (unchanged; the ONLY source of truth:
                             orders, payments, OTP codes, jobs)
```

* **One Key Value instance per deployment** (= per restaurant, CLAUDE.md rule 1). If one instance
  is ever shared, a **mandatory unique key prefix per deployment**: rooms are named
  `tenant:<dbName>:…`, so two restaurants whose databases share a name would otherwise exchange
  events.
* **Adapter choice: `@socket.io/redis-streams-adapter`** over the classic `@socket.io/redis-adapter`.
  The Streams adapter supports connection-state recovery; the classic one doesn't and, while
  disconnected from Redis, delivers only to the local server's clients [EXTERNAL]. Set a bounded
  stream length (`maxLen`). Validate its behaviour after a Redis reconnect in staging (§7); the
  docs note a recovery-duplication issue that was addressed in later versions [EXTERNAL].
* **Transports:** WebSocket-only on server and clients whenever more than one instance can run,
  which includes Render deploy overlap. Socket.IO's docs: without long-polling, sticky sessions
  aren't required [EXTERNAL]. Trade-off: a network that blocks WebSockets can no longer fall back.
  Restaurant Wi-Fi and mobile data normally allow them; verify in staging from real devices.
* **Offline Edition (LOCAL mode):** Redis stays **off** (single PC, single process). The server
  must run unchanged without `REDIS_URL`.

### 4.3 What never touches Redis

Order placement and all order writes, payment initiate/status/callback/webhook/reconciliation,
KOT/Bill job persistence, inventory, OTP codes, JWT/auth decisions, PhonePe tokens. Redis carries
only **fan-out of already-committed events** and **counters**.

### 4.4 Prerequisites that don't need Redis (do these first)

1. Move the chef/rider SMS OTP (`waiterCache`) and its try counter to MongoDB: on the `User`
   document, the way admin OTP already works, hashed, with expiry. The same for `adminOtpFails`
   (atomic `$inc`).
2. `app.set("trust proxy", 1)` (Render's single proxy hop; verify the hop count in staging) so
   `req.ip` is the client and `byIp` limits per customer.
3. WebSocket-only transport (server option plus all five clients), behind a setting, staged.
4. Cluster-ready disconnects: join **every** authenticated socket (customers too) to `user:{id}`,
   and replace the local loops with `io.in(rooms.user(...)).disconnectSockets(true)`. This works
   with and without an adapter.

---

## 5. Required code changes (proposed only, not made)

| # | Change | Files | Risk |
|---|---|---|---|
| 5.1 | `config/redis.js`: the only place that reads `REDIS_URL` (pattern of `config/deploymentMode.js`). Unset → `null` → today's single-process behaviour, unchanged. Lazy connect; `connect` never awaited before `server.listen`; bounded offline queue; no URL in logs | new file | low |
| 5.2 | Adapter wiring in `initSocket`: if a Redis client exists, `io.adapter(createAdapter(client, { streamName: \`${prefix}:sio\`, maxLen }))`; otherwise the in-memory adapter | `sockets/socket.js` | medium (staging) |
| 5.3 | WebSocket-only transport option (server) + `transports: ["websocket"]` in admin, waiter, kitchen, customer, delivery clients | `sockets/socket.js`, 5 × `socketService`/socket files | medium (network compatibility) |
| 5.4 | Cluster-wide disconnects (4.4 #4) | `sockets/socket.js` | low |
| 5.5 | Rate-limit store abstraction: `memory` (today) or `redis` (`INCR` + `PEXPIRE` in one `MULTI`), **automatic fallback to memory** on any Redis error; `otpGuard` moved onto it | `middleware/rateLimit.js`, `utils/otpGuard.js` | low |
| 5.6 | OTP state to MongoDB (4.4 #1) | `controllers/authController.js`, `config/getModels.js` (fields only; no index needed) | medium: login path, needs tests |
| 5.7 | `trust proxy` (4.4 #2) | `server.js` | low |
| 5.8 | "Resync" after a Redis outage: when the Redis client reconnects, each instance emits `sync:required` to its **own** sockets (local emit, no Redis needed); clients refetch (existing `useLiveOrders` / kitchen `backfill` / customer order reload) | `sockets/socket.js`, the four apps' live-data hooks | low |
| 5.9 | Health: `GET /api/health` adds `realtime: { adapter: "redis"|"memory", redis: "up"|"down" }`, no host or URL | `server.js` | low |
| 5.10 | Optional tick lease in MongoDB (one instance polls) | `server.js` | low; only with ≥ 3 instances |
| 5.11 | Packages (**not installed**): `@socket.io/redis-streams-adapter`, `redis` (node-redis v4+) | `restaurant-server/package.json` | approval needed |
| 5.12 | Tests: `test/rateLimitStore.test.js` (fallback); multi-instance socket harness for staging (two servers + Key Value) extending `docs/performance-audit/benchmarks/security-verify.mjs` | tests | — |

Nothing in payment services, order services or the state machine changes.

---

## 6. Failure and recovery strategy

| Situation | Required behaviour | How |
|---|---|---|
| Redis unreachable **at startup** | server starts and serves; realtime works per instance | 5.1: no `await` on connect before `listen`; adapter attaches once ready, in-memory until then |
| Redis drops **while running**: **order creation** | **must succeed** | orders never touch Redis; the emit after commit is fire-and-forget; a failed publish is logged, never thrown into the request |
| **Payments** | unaffected | no Redis on any payment path; rate limiters are **never** applied to `/payments/phonepe/callback` or `/webhook` |
| Persistence | MongoDB only | unchanged |
| **Live events during the outage** | clients connected to *other* instances may miss events | classic adapter: local-only delivery [EXTERNAL]; Streams adapter: validate catch-up in staging. **In all cases:** on Redis recovery, `sync:required` → every client refetches from MongoDB (5.8). Clients also refetch on any socket reconnect (existing) |
| **Socket reconnection** | a dropped client reconnects to any instance and is whole again | JWT handshake is stateless (DB lookup only); rooms re-joined at handshake; REST refetch on `connect` (existing; customer order-room re-join = Phase 2 R2). Optional connection-state recovery with the Streams adapter, never relied on as the only mechanism |
| **Rate limiting during the outage** | degrade, don't open | fallback to the in-memory limiter: per-instance limits, never unlimited. OTP send throttle stays bounded. Logged once per outage |
| Redis memory full | no crash | bounded streams (`maxLen`), TTL on every counter key, alerts at 70 % memory; `noeviction` policy (writes fail → fallback paths) rather than silently evicting |
| Redis data loss (restart without persistence) | harmless | nothing durable is stored there: counters reset, the stream restarts, clients resync |
| Render deploy overlap | no lost events | adapter spans old and new instance; resync covers the rest |
| Rollback | switch off without code revert | unset `REDIS_URL` → in-memory adapter and limiter (single instance only) |

---

## 7. Staging verification checklist

Requires the staging environment (`docs/performance-audit/17` §6 item 1) **plus** a staging Key
Value instance and **two** staging backend instances. Nothing here may run against production.

- [ ] **Baseline without Redis, 2 instances:** reproduce the expected failure: an event triggered
      via instance B not reaching a socket on A; chef OTP send on A, verify on B → fails (shows
      the prerequisites are real). *(Instance pinning: test clients can target instances via
      Render's per-instance addressing if available, or run two staging services behind one hostname.)*
- [ ] **Cross-instance delivery:** admin, waiter, chef and customer sockets spread over both
      instances; place / accept / ready / serve / cancel via either instance → every expected event
      arrives on every socket exactly once (`security-verify.mjs`-style recorder, extended to 2 instances).
- [ ] **No duplicates:** tick-driven events (auto-send KOT, pay-first) arrive once, although both
      instances run the ticks; the print-service receives each `kot:created` once and `get-queue`
      lists each job once.
- [ ] **Delivery latency:** p50/p95 of event arrival with the adapter vs single instance (harness
      from `benchmarks/bench.mjs`); acceptance: p95 increase < 20 ms.
- [ ] **Reconnection:** kill instance A under load → its clients reconnect to B, refetch, nothing
      missing; staff not logged out (`session-ended.test.mjs` logic).
- [ ] **Deploy overlap:** run a zero-downtime deploy during an active order flow → no missed events.
- [ ] **WebSocket-only transport:** from real devices (restaurant Wi-Fi, 4G, the kitchen tablet,
      print-service PC) → connections succeed; no polling attempts in the logs.
- [ ] **Redis disconnection:** block Redis (suspend the Key Value instance or revoke network
      access) mid-flow →
  - [ ] orders still 201; payments unaffected (PhonePe sandbox only);
  - [ ] rate limiting falls back to memory (limits still enforced per instance);
  - [ ] health endpoint reports `redis: down`;
  - [ ] on recovery, `sync:required` reaches all clients and their lists match MongoDB.
- [ ] **Cache invalidation:** only if a cache is added later (none proposed): an admin profile edit
      on A is visible through B within the TTL.
- [ ] **Distributed rate limits:** 6th WhatsApp test, 61st tracking call, 2nd OTP within 30 s →
      refused **regardless of instance**; counters expire on time; with `trust proxy`, two different
      client IPs have separate buckets.
- [ ] **Deactivation across instances:** deactivate a waiter connected to the other instance → its
      socket is closed within 1 s.
- [ ] **OTP across instances** (after 5.6): send on A, verify on B → success; 5 wrong tries across
      both instances → locked.
- [ ] **Key isolation:** a second staging deployment with a different prefix on the same Key Value
      receives nothing from the first.
- [ ] **Offline Edition:** LOCAL mode without `REDIS_URL` → unchanged (existing `localBoot`/
      `localAuth` tests green).
- [ ] **Regression:** backend suite (1,100 / the known 6), `security-verify`, `session-ended`,
      `compat-verify`, all builds.

---

## 8. Environment variables and secret management (proposed; none created)

| Variable | Where | Secret? | Purpose |
|---|---|---|---|
| `REDIS_URL` | backend (Render env / env group) | **yes**: treat like `MONGO_URI` | Render Key Value **internal** URL. Unset = no Redis (today's behaviour, required for LOCAL mode) |
| `REDIS_KEY_PREFIX` | backend | no | unique per deployment, e.g. `zen:<restaurant-slug>:<env>`; mandatory if a Key Value is ever shared |
| `REDIS_REQUIRED` *(optional)* | backend | no | `false` (default): start and degrade without Redis; `true` only if an operator wants startup to fail without it (not recommended) |
| `SOCKET_TRANSPORTS` *(optional)* | backend + `config.js` of each app | no | `websocket` when multi-instance; default unchanged |

Rules:
* Never in the repo. Add **placeholders only** to `restaurant-server/.env.example`
  (`REDIS_URL=` with a comment), as for the existing variables.
* Set it in Render's dashboard (ideally a shared **environment group** for the backend instances);
  staging and production get **different** Key Value instances and URLs.
* Keep Key Value **external access disabled**. Internal connections are unauthenticated by
  default [EXTERNAL], so the network boundary is the control. Enable AUTH if the provider allows it
  at no cost.
* Never log the URL or host (same rule the probes follow). The health endpoint reports only up/down.
* Rotation: recreate or rotate the Key Value credential and update the env var. Nothing durable is
  lost (§6).
* `config/securityCheck.js`: warn (not stop) if `REDIS_URL` is set to a non-private host in production.

---

## 9. Cost and operational considerations

| Item | Consideration |
|---|---|
| Key Value plan | from $0 (free tier: limited, not for production); paid plans per Render's current pricing page [EXTERNAL]. Render lowered Key Value prices for ≥ 1 GB plans from 2026-10-01 [EXTERNAL]. **Needed size is tiny:** rate-limit keys (bytes each, TTL'd) plus a bounded event stream ([ESTIMATE]: `maxLen` 10,000 × ~2.5 KB ≈ 25 MB worst case; far less after Phase 3 slim payloads). The smallest paid plan is ample |
| **The real cost is the 2nd backend instance**, not Redis | Redis only makes sense together with horizontal scaling; budget the second Render web instance first |
| Latency | same-region private network: ~1 ms per publish [ESTIMATE]; adds one hop to cross-instance event delivery only |
| Operations | monitor memory, connection count, evictions (should be 0), stream length; alert on `redis: down`; include Key Value in the incident runbook; no backups needed (no durable data) |
| Complexity | one more managed dependency, one more failure mode (designed to degrade, §6), one more secret |
| Timing | after staging exists; after the §4.4 prerequisites; together with the decision to run ≥ 2 instances |

---

## 10. Recommended sequence (for approval)

1. Build staging (pending decision MDR-13).
2. Implement the **non-Redis prerequisites** (§4.4: OTP to MongoDB, `trust proxy`, cluster-ready
   disconnects, WebSocket-only option). These are useful even with one instance: deploy overlap,
   restarts.
3. Approve packages and a **staging** Key Value instance; implement 5.1–5.5, 5.8, 5.9.
4. Run §7 on staging with two instances.
5. Only then decide production: Key Value (paid, same region) plus a second instance.

Not recommended at any step: Redis caching of dashboards or API responses, BullMQ, moving any
durable state (orders, payments, OTP) into Redis.

## Sources

* [Render — Key Value](https://render.com/docs/key-value) · [Valkey FAQ](https://render.com/docs/valkey-faq) · [Render pricing](https://render.com/pricing.md) · [Key Value price changes](https://render.com/changelog/added-two-key-value-plans-and-lowered-prices-for-larger-existing-plans)
* [Render — WebSockets (random instance per connection)](https://render.com/docs/websocket) · [Render community: sticky sessions](https://community.render.com/t/do-you-support-websocket-sticky-session/6511) · [Render feedback: sticky session request](https://feedback.render.com/features/p/sticky-session)
* [Socket.IO — Using multiple nodes](https://socket.io/docs/v4/using-multiple-nodes) · [Redis adapter](https://socket.io/docs/v4/redis-adapter/) · [Redis Streams adapter](https://socket.io/docs/v4/redis-streams-adapter/) · [Connection state recovery](https://socket.io/docs/v4/connection-state-recovery/) · [socket.io issue #5419](https://github.com/socketio/socket.io/issues/5419)
