# 09 — Step 0: production measurements

Date: 2027-01-02. Step 0 was **read-only**. No Render setting, Atlas setting, database, index or
environment variable was read from a production console, changed or written.

**Result in one line:** the repository does **not** contain the production infrastructure facts
(Render region/plan/instances, Atlas region/tier). No production latency was measured, because
measuring requires access that was not granted, and a measurement from the development PC would
not be the Render↔Atlas number anyway. Everything the owner needs to run is in §5, including a
ready-made read-only probe.

Labels used: **[VERIFIED-PROD]** verified production measurement · **[CONFIG]** existing
configuration evidence · **[LOCAL]** local measurement · **[ESTIMATE]** · **[N/A]** not available.

## 1. Render

| Item | Finding | Label |
|---|---|---|
| Service | backend is a Render web service at `https://zen-os-backend.onrender.com` (the URL in the frontends' runtime config) | [CONFIG] |
| Blueprint / IaC | **none**: no `render.yaml`, `Procfile`, `Dockerfile` or `*.toml` in the repo. The service is configured only in the Render dashboard | [CONFIG] |
| Start command | `npm start` → `node server.js` (`restaurant-server/package.json`). No `engines.node` field, so the Node version is Render's default or a dashboard setting | [CONFIG] |
| Health check | `GET /api/health` returns `{ status, time, mode, commit: RENDER_GIT_COMMIT }`, with no DB access (cheap, good for a Render health check). Whether it is configured as the Render health-check path is not in the repo | [CONFIG] / [N/A] |
| Region | not in the repo (the `*.onrender.com` hostname doesn't encode a region) | **[N/A]** |
| Instance type / CPU / RAM | not in the repo | **[N/A]** |
| Instance count | the code assumes **one** instance (in-memory Socket.IO adapter, in-memory rate limiter, local socket helpers; see 06). Actual count not in the repo | [CONFIG] / [N/A] |
| Sleep / cold start | free-plan services sleep after inactivity. Plan not in the repo. Local boot to healthy: **1.6–2.3 s**, first dashboard after boot **145–499 ms** ([LOCAL], 08 §6). A sleeping Render instance adds container start on top | [N/A] / [LOCAL] |
| Background jobs | 6 in-process ticks start with the web process (`server.js`). With a sleeping instance, auto-send-to-kitchen and pay-first expiry **stop while asleep** | [CONFIG] |
| Existing docs | `docs/system-design/17-deployment-infrastructure.md` also marks Render tier/sleep and Atlas tier as UNKNOWN | [CONFIG] |

## 2. MongoDB Atlas

| Item | Finding | Label |
|---|---|---|
| Connection string shape | `restaurant-server/.env` holds a `mongodb+srv://…@<cluster>.<project-id>.mongodb.net (redacted)/…` URI with **no query options**. Only the scheme, host suffix and option names were inspected; no credential or hostname was printed | [CONFIG] |
| Driver options | `config/db.js`: `serverSelectionTimeoutMS: 10000`, `socketTimeoutMS: 45000`; pool defaults (`maxPoolSize` 100, `minPoolSize` 0); `autoIndex` default **on** (Mongoose builds declared indexes at startup; see 13 §3) | [CONFIG] |
| DNS | cloud mode forces resolvers 1.1.1.1 / 8.8.8.8 (`server.js`) for the SRV lookup | [CONFIG] |
| Region | the SRV hostname doesn't encode the region | **[N/A]** |
| Tier | not in the repo. Relevant: at a measured 2.2 KB/order, M0's 512 MB cap is ≈ 2–3 years of orders ([ESTIMATE], 03 §4) | **[N/A]** |
| Same region as Render? | unknown, because neither region is known | **[N/A]** |
| Production indexes | not inspected (no Atlas access). The **declared** indexes are listed in 03 §1; Mongoose creates missing declared indexes on startup, so production most likely has at least those. That is an inference, not a fact | [CONFIG] / [N/A] |
| Slow-query data | Atlas Performance Advisor / Query Profiler not accessible from here | **[N/A]** |

## 3. Backend ↔ database latency

**Not measured.** [N/A]

* No authorization was given to connect to the production cluster. The brief said "if
  authorized", and the credentials in the local `.env` were deliberately not used.
* A probe run from the development PC would measure *PC → Atlas*, not *Render → Atlas*, which is
  the latency that multiplies the 12 sequential round trips per order (08 §7). It would be
  misleading as a production figure.
* The local benchmark ([LOCAL]) has ≈0 ms DB RTT, so it shows server and query cost only.

## 4. Slow-query observations

From production: [N/A]. From the local replica of the schema at 75k orders ([LOCAL], 08 §5 and
11): the collection scans are the duplicate-order lookup (fixed in Phase 1), the dashboard's
`ordersByStatus` and all-time revenue (no longer on the per-event path after Phase 1), the "All
orders" summary without a date, search, and "my orders" without the user index (index declared in
Phase 1, built by the owner: 13 §3). Atlas Performance Advisor should show the same shapes. If
it shows others, they weren't covered by the local data.

## 5. What the owner must provide or run (all read-only)

1. **Render dashboard** → service `zen-os-backend`: region, instance type, plan (does it sleep?),
   instance count, health-check path, Node version.
2. **Atlas UI** → cluster: provider + region, tier (M0/M2/M5/M10…), Performance Advisor
   suggestions, Query Profiler top 10 slow operations (last 7 days), and
   `db.orders.getIndexes()` output (index names and keys only).
3. **Render → Atlas RTT.** From the Render service **Shell** tab (this uses the service's own
   `MONGO_URI` and prints no secret), run the read-only probe shipped at
   `docs/performance-audit/benchmarks/rtt-probe.mjs`:
   ```
   node docs/performance-audit/benchmarks/rtt-probe.mjs
   ```
   It runs only `ping` and `hello` admin commands (no collection is read, nothing is written):
   it prints connect time, then p50/p95/avg of 30 pings. Paste the output into §6.
4. **Order volume:** `db.orders.estimatedDocumentCount()` and `db.orders.stats().avgObjSize`
   (metadata only).

## 6. Recommended infrastructure improvements (pending the facts above)

| Condition | Recommendation | Label |
|---|---|---|
| Render and Atlas in different regions, or RTT > 10 ms | move one so both sit in the same cloud region. This beats every code change: 12 sequential trips × RTT per order (08 §7) | [ESTIMATE] |
| Render plan sleeps | move to an always-on instance. A sleeping backend delays the first order and stops the kitchen auto-send and pay-first ticks | [CONFIG] |
| Atlas M0/M2/M5 (shared) | plan the move to a dedicated tier before data approaches the storage cap; shared tiers also throttle operations | [ESTIMATE] |
| More than one Render instance | don't run more than one until the Redis adapter and the other single-instance assumptions are handled (06 §3) | [CONFIG] |
| Health check | point the Render health check at `/api/health` (no DB work) | [CONFIG] |

## 7. Measurements to paste here when available

| Metric | Value | Label |
|---|---|---|
| Render region | | |
| Atlas region / tier | | |
| Connect time (first `ping`) | | |
| `ping` p50 / p95 / avg (30 samples) | | |
| orders count / avg size | | |
