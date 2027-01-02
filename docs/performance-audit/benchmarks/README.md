# Performance and security harness (local only)

Every script here runs against a **throwaway in-memory MongoDB on 127.0.0.1**
(mongodb-memory-server, already a backend devDependency). None reads the repo `.env`, and each
refuses any non-local database URI. **Never point them at production.** The two exceptions are
`rtt-probe.mjs` and `index-diff.mjs`, which are read-only and meant for the Render shell.

| Script | What it does |
|---|---|
| `bench.mjs <orders> <out.json>` | seeds N synthetic orders, starts the real `restaurant-server/server.js` with `preload.mjs`, measures API latency, the order lifecycle with real sockets, the duplicate-order query, sidebar counts, a 20-order burst, reconnect behaviour, idle load and query plans |
| `preload.mjs` | loaded into the server with `--import`: MongoDB command monitoring (duration + filter **shape**, never values), event-loop delay, CPU, memory, served on 127.0.0.1:5199 |
| `security-verify.mjs <out.json>` | two restaurants (two DBs, two server processes); records what every role's socket receives; checks handshake refusal of deactivated accounts, cross-customer access and `/api/test-whatsapp` |
| `session-ended.test.mjs` | Admin/Waiter/Kitchen session-end handling: unit tests of each app's `sessionEnd.js` + a real server where a manager, a waiter and a chef are deactivated live (doc 14 §4) |
| `index-diff.mjs` | **read-only**: declared (schemas) vs existing indexes of the database in `MONGO_URI`, including what Mongoose autoIndex would build at the next start (doc 16 §2) |
| `compat-verify.mjs <out.json>` | deployment-compatibility run of every workflow (customer, admin, waiter, chef, print-service protocol, guest tracking, PhonePe return without a real payment, reconnection) against the working tree (doc 17 §3) |
| `index-staging-run.mjs` | the staging procedure for the approved manual index: inventory, equivalence check, before/after `explain`, create. **Refuses** unless `--confirm-database` matches and the name contains staging/stage/test; read-only without `--apply`; never drops (doc 17 §2) |
| `rtt-probe.mjs` | **read-only** Render → Atlas latency probe (`hello` + `ping` only, prints timings only). Run it from the Render shell (see 09 §5) |
| `results/` | the before/after outputs used in docs 11 and 12 |

The first run of the in-memory MongoDB uses the binary cached at
`restaurant-server/node_modules/.cache/mongodb-memory-server/` when present (set automatically).
Otherwise mongodb-memory-server downloads one (≈600 MB).

```
node bench.mjs 10000 results/after-10k.json
node bench.mjs 75000 results/after-75k.json
node security-verify.mjs results/after-security.json
```
