# 05 — React optimization

**Method and limits.** This part is a **code review**, not a profiling session. No React
DevTools Profiler trace was recorded, because that needs the real apps on real staff devices.
Following the brief ("only where profiling justifies them"), every item below is marked either
**DO** (justified by measured network/server cost or a provable render pattern) or **PROFILE
FIRST** (a plausible gain that must be confirmed with the Profiler on the slowest real device,
e.g. the kitchen tablet, before changing code).

Constraint (CLAUDE.md): no state library, no UI kit. Everything below uses plain React.

## 1. What the apps do today

| App / screen | Render pattern | Network pattern |
|---|---|---|
| Admin `OrdersPage.jsx` (2,717 lines, one module) | live list kept in state and patched in place by socket events (`upsertOrder`); page-level `nowTick` every 30 s; a 1 s `useNow` inside each `SendCountdown` | one live load (**362 KB raw / 29 KB gzip**), refetch only on reconnect or while disconnected |
| Admin `AdminLayout.jsx` | sidebar badges from `getDashboard()` | **dashboard refetch after every order-event burst** (B2) |
| Waiter `OrdersPage.jsx` | list replaced on each load | **refetch 100 orders per event + every 30 s + on focus** (B4) |
| Waiter `TablesPage`, `OrderDetailPage` | page-level 1 s ticker in `OrderDetailPage` | 30 s polling each |
| Kitchen `KitchenBoardPage.jsx` | **page-level `useNow()` ticking every 1 s** → the whole board and every `KitchenTicket` re-render each second | full `backfill()` on each `kot:created` (3 KB, cheap) |
| Customer | menu socket for `menu:updated`; order page 1 s ticker | menu refresh interval; delivery card 30 s |

Bundles (existing `admin/dist`, built 2026-12-31): `vendor` 106 KB gzip, `index` 65 KB,
`LoginPage` 38 KB; the Bengali strings (69 KB gzip) are lazy-loaded. Pages are `lazy()` and
prefetched after first paint. The PWA precaches the shell, so repeat loads are local.
**No bundle work is recommended.**

## 2. Recommendations

### RE1 (DO) — Admin sidebar badge without a dashboard refetch

* **Current problem.** Every order event makes every open admin tab call the full dashboard
  (269 ms server at 75k, scanning every order).
* **Root cause.** The badge needs only the number of live orders.
* **Proposed solution.** Call the lightweight counts endpoint from 02 §B2 / 03 M3 in
  `refreshCounts`. Keep the full `getDashboard()` only for `DashboardPage` and on mount.
* **Expected benefit.** About 430 ms of DB work saved per event per tab; the badge updates within
  the 800 ms debounce plus < 5 ms.
* **Risk.** Low.
* **Files.** `admin/src/pages/admin/AdminLayout.jsx`, `admin/src/services/adminService.js`.
* **Testing.** `npm run build`. Place and complete an order, and watch the badge go 0 → 1 → 0.

### RE2 (DO) — Waiter list: apply events in place

* **Current problem / root cause / solution.** See 02 §B4. Reuse the admin `upsertOrder` pattern
  (with the SK3 freshness guard) and `useLiveOrders(load, { events: false })`. Remove the
  unconditional 30 s `setInterval(load)`, because the hook already polls while disconnected.
* **Expected benefit.** Waiter update latency ≈ socket latency instead of 300 ms debounce + HTTP
  round trip + 82 ms server (ESTIMATE). About 95 % fewer list requests.
* **Risk.** Medium-low (list correctness depends on the events), mitigated by the reconnect refetch.
* **Files.** `waiter/src/pages/OrdersPage.jsx`, `TablesPage.jsx`, `OrderDetailPage.jsx`.
* **Testing.** `npm run build`. Two-device manual test. Airplane-mode test.

### RE3 (DO) — Freshness-guarded merges

SK3 in 04: compare `updatedAt` before applying, and merge per id on refetch. This prevents a brief
status regression when a refetch and an event cross. Files: admin `OrdersPage.jsx`, kitchen
`KitchenBoardPage.jsx`, waiter list.

### RE4 (DO) — Kitchen: alert for orders that arrive during a disconnect

R3 in 02. In `backfill()`, after the first successful load, play the alert or show a toast for
PREPARING orders that weren't on the board before. Risk: low (alerts only). File:
`kitchen/src/pages/KitchenBoardPage.jsx`.

### RE5 (PROFILE FIRST) — Kitchen board re-renders everything every second

* **Current problem.** `const now = useNow()` (1 s) sits at the page level, so every ticket
  re-renders every second. The ticket only shows **whole minutes** (`elapsedMin`), and the header
  clock shows `h:mm`.
* **Proposed solution.** Tick at minute resolution (or every 15 s) for `now`, and/or wrap
  `KitchenTicket` in `React.memo` so it gets a minute value, not a `Date`.
* **Expected benefit.** About 60× fewer board renders. Matters only on low-end tablets, so
  **confirm with the Profiler** (commit duration per second with ~20 tickets).
* **Risk.** Low.
* **Files.** `kitchen/src/pages/KitchenBoardPage.jsx`.

### RE6 (PROFILE FIRST) — Admin `OrdersPage` size and 30 s page re-render

The page-level `nowTick` (30 s) re-renders the entire 2.7k-line page tree. Per-row countdowns
already tick locally, which is good. Measure the 30 s commit with ~50 live orders. If it is
above ≈ 16 ms on the admin's real device, memoize the row component (`React.memo` with an
`order`+`minute` key), or move `nowTick` into the components that show relative time. Don't
split the file for performance alone; splitting carries regression risk for no measured gain.

### RE7 (NOT RECOMMENDED) — Virtualization

The live set is tens of orders, and "All orders" is server-paged at 20 rows. Virtualization would
add complexity (and a dependency, or a hand-rolled windowing layer) for no measurable benefit at
this size. Revisit only if a profiled list shows more than ≈ 300 rendered rows.

### RE8 (DO, small) — Customer tracking re-join

R2: re-emit `join-order` on socket `connect` and refetch the order once.
File: `customer/src/services/socketService.js`. Risk: low.

## 3. Measuring React changes

1. React DevTools Profiler → "Record why each component rendered", on a production build
   (`npm run build && npm run preview`) on the slowest real device.
2. Scenarios: admin Orders with 50 live orders during an event burst; kitchen board with 20
   tickets idle for 60 s; waiter list during a status change.
3. Record commits per minute and commit duration p95. Accept an optimization only if it improves
   those by at least 30 %, and the build gate (`npm run build`) passes.
