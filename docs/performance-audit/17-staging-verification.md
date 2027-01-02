# 17 — Staging approval and final pre-production verification

Date: 2027-01-02. Approved scope: prepare and verify staging; create the approved customer index
in **staging only**. Not approved, and not done: production deployment, production index,
production database or environment changes, commits or pushes.

## 0. Blocking finding: there is no staging environment

| Evidence | Source |
|---|---|
| "RSK-17 · Testing and demos on production (**no staging**) · **No staging config** · Open" | `business-documentation/final-package/management/MGT-06-Risk-Register.md` |
| "MDR-13 · Staging environment and its cost · … · **Open**" | `…/MGT-03-Management-Decision-Register.md` |
| "A missing staging environment is a gap to close" | `business-documentation/archive/phase-1-originals/15-Security-and-Deployment-Policy.md` |
| The only database URI on this machine is `MONGO_URI` in `restaurant-server/.env`; its database name contains no test/staging marker | inspected without printing it |

So **no index was created anywhere.** Running the procedure against the only available URI would
have meant touching (most likely) production, which is not approved. Instead:

* the **exact staging procedure is ready as a guarded script** (`benchmarks/index-staging-run.mjs`).
  It refuses to run unless `--confirm-database` equals the URI's database and the name contains
  `staging`, `stage` or `test`; it is read-only without `--apply`; it never drops anything;
* it was **rehearsed end to end** on a local throwaway database with 75,001 orders (§2). Those
  numbers are **[LOCAL REHEARSAL]**, not staging.

**To finish Step 2 for real** the owner needs a staging database: a separate Atlas project or
cluster, or at least a separate database whose name contains "staging", loaded with a copy or a
synthetic seed, not production. Then run §2.4.

## 1. Security verification: PhonePe payment-return token

Implementation: `restaurant-server/utils/guestOrderToken.js` (`signPaymentReturnToken`,
`verifyPaymentReturnToken`), used only by `controllers/paymentController.js` and
`services/orderService.js assertCanViewPaymentStatus`. **Payment verification, callback, webhook
and reconciliation code is unchanged** (`git diff` empty for `paymentService.js`,
`paymentReconService.js`, `payFirstService.js`, `paymentRoutes.js`).

| Requirement | Verdict | Evidence |
|---|---|---|
| Cryptographically signed | **PASS** | HMAC-SHA256 with a key derived from `JWT_SECRET` (`HMAC(JWT_SECRET, "zen-payment-return-v1")`), compared with `crypto.timingSafeEqual`. Tests: tampered MAC → 401; same token shape minted with a different secret → refused |
| Bound to exactly one order | **PASS** | the MAC covers `payment-return:<orderId>:<exp>`. Test: token for order B used on order A → 401 |
| Can't access another order | **PASS** | as above; a *logged-in other customer* with a valid token for this order → still 403 |
| Expiry enforced server-side | **PASS** | `exp` (now + 2 h, set by the server) is inside the MAC and checked against the server clock. Tests: expired → 401; an expired token with a rewritten, later expiry → refused (MAC breaks) |
| No customer PII in the token | **PASS** | format `<exp base36>.<43-char MAC>`. Test asserts it contains no order ID, order number, phone, name or email |
| Can't retrieve full order documents | **PASS** | accepted only by `GET /api/payments/phonepe/status/:id`, whose response is a fixed PII-free key set (`status, paymentStatus, paymentMethod, paymentState, displayState, canRetry, orderNumber, total, paymentDeadline, paymentReference`). `GET /api/orders/:id` with the token → 401; `POST …/initiate` with the token → 401 |
| Not unnecessarily exposed in logs | **PASS (backend)** / **ACCEPTED (customer host)** | The API receives it only as the header `x-payment-return-token`, never in an API URL. The backend has no request logger and never logs headers, URLs or the PhonePe request payload (checked). It *is* in the customer page URL (`…/order/:id?payment=phonepe&rt=…`), so the customer-app host's access log and PhonePe (which receives the redirect URL) see it. **New:** the customer app now moves it into `sessionStorage` and removes it from the address bar immediately (`history.replace`), so it doesn't stay in browser history, bookmarks, screenshots or shared links. What's left is low value: PII-free status of one order, 2 h |
| Referrer policy prevents leakage | **PASS (new)** | `customer/index.html` now sets `<meta name="referrer" content="strict-origin-when-cross-origin">` explicitly. It used to rely on browser defaults, and older Android WebViews send full URLs. Third parties (Cloudinary images, fonts, Firebase, PhonePe) get only the origin, never a path or query. Origin is kept so referrer-restricted API keys keep working. Combined with the URL strip, the token is no longer in the URL when other resources load |
| CORS allows only intended origins and headers | **Headers: PASS · Origins: NOT MET (pre-existing, risk assessed)** | Allowed headers are an explicit list (`Content-Type, Authorization, x-guest-order-token, x-payment-return-token`). Preflight verified. **Origin is `*`** for REST and Socket.IO. No cookies and no credentialed CORS are used anywhere (checked all apps): every credential is a bearer header the page must already hold, so a hostile origin can't act as a visitor and can only use credentials it already has. An origin allowlist needs the real list of production frontend origins (not in the repo), and it is a production-behaviour change, so it is **not changed**. Recommendation in §7 |

Tests: `restaurant-server/test/securityHardening.test.js`, **25 / 25** (3 token-property tests added
in this step).

## 2. Staging index: rehearsal (local) and the real procedure

### 2.1 Spec reviewed: `restaurant-server/config/manualIndexes.js`

`orders`, key `{ user: 1, createdAt: -1 }`, name `user_1_createdAt_-1`. Serves only
`GET /api/orders/my`. Not declared in any schema, so no deploy can build it.

### 2.2 Rehearsal results **[LOCAL REHEARSAL, 75,001 synthetic orders; not staging]**

| Step | Result |
|---|---|
| Guard: production-like DB name (`zen_prodlike`) with `--apply` | **refused** (exit 2), no index created there (verified) |
| Guard: `--confirm-database` not matching the URI | **refused** (exit 2) |
| Read-only run (no `--apply`) | inventory + explain only; index still absent afterwards |
| Collection before | 75,001 docs · 67.8 MB data · avg 903 B · 12 indexes · 15.75 MB index size |
| Existing index definitions recorded | the 12 declared ones (`_id`, `orderId` unique, `idempotencyKey` partial unique, `status+createdAt`, `createdAt`, `tableSession`, `confirmedAt`, `deliveredAt`, `completedAt`, `paidAt`, `parentOrder` partial, `payment.merchantTransactionId` partial). Full list in `benchmarks/results/index-rehearsal.json` |
| Equivalent index (same key, or any index starting with `user`) | **none** |
| Create | `createIndex({ user: 1, createdAt: -1 }, { name: "user_1_createdAt_-1" })` → OK in **283 ms**, no error, no build in progress afterwards (`currentOp`) |
| Index present after | yes (13 indexes, index size 17.10 MB, so **+1.35 MB for 75k orders**) |
| Re-run with `--apply` | skipped ("same key already exists"): idempotent |

**Query execution, "My orders" (`find({ user }).sort({ createdAt: -1 }).limit(20)`):**

| Sample customer | Before: plan / keys / docs / returned / ms | After: plan / keys / docs / returned / ms |
|---|---|---|
| 38 orders | IXSCAN `createdAt_-1` / **38,130 / 38,130** / 20 / 55 | IXSCAN **`user_1_createdAt_-1`** / **20 / 20** / 20 / 0 |
| 1 order (worst case for the old plan) | IXSCAN `createdAt_-1` / **75,001 / 75,001** / 1 / 104 | IXSCAN **`user_1_createdAt_-1`** / **1 / 1** / 1 / 0 |

No in-memory SORT in either plan after.

### 2.3 Index safety: `index-diff.mjs` **[LOCAL REHEARSAL]**

| | Before the manual index | After |
|---|---|---|
| Already present (declared) | all declared indexes | same |
| **Missing declared = what Mongoose would auto-create at next start** | **none** | **none** |
| Manual index `user_1_createdAt_-1` | absent | **present** |
| Extra (present but declared nowhere) | none | none |
| Destructive operations | **none exist in the code**: no `syncIndexes()` and no `dropIndex` anywhere in the server; the two scripts only create. Nothing was dropped | — |

On the real staging DB (and later on production, read-only), `missingDeclared` may **not** be empty
if that database is older than the code. Anything listed there would be auto-built at the next
server start (pre-existing Mongoose behaviour). Review it before each deploy.

### 2.4 Commands for the real staging run (owner)

```
# from the repo root, in a shell whose MONGO_URI points at the STAGING database
node docs/performance-audit/benchmarks/index-diff.mjs                                   > staging-index-diff-before.json
node docs/performance-audit/benchmarks/index-staging-run.mjs --confirm-database <staging db name> --out staging-index-before.json   # read-only
node docs/performance-audit/benchmarks/index-staging-run.mjs --confirm-database <staging db name> --apply --out staging-index-apply.json
node docs/performance-audit/benchmarks/index-diff.mjs                                   > staging-index-diff-after.json
```

Rollback (staging): `db.orders.dropIndex("user_1_createdAt_-1")` (manual, in mongosh; the scripts
never drop).

## 3. Deployment compatibility **[LOCAL STAND-IN FOR STAGING]**

`benchmarks/compat-verify.mjs`: the real backend from this working tree, a throwaway replica set,
real sockets for admin, waiter, chef, customer, a guest and the **print-service protocol**
(printer-device key). No real payment, no real customer, no SMS/WhatsApp, no Firebase.
**33 pass / 0 fail / 1 known.**

| Order / area | Check | Result |
|---|---|---|
| 1 Backend · **Firebase auth** | OTP/Firebase login code untouched (`git diff`: no auth controller, routes, firebase, auth context or auth middleware file changed) | PASS |
| | JWT REST works for admin, waiter, chef, customer | PASS |
| | *Real Firebase OTP can't run locally (needs the Firebase project)* | verify on staging |
| **Customer order history** | place order (201); `GET /orders/my` lists it; query uses `user_1_createdAt_-1` once built | PASS |
| **PhonePe payment return** | without login, with `rt` → 200 restricted, no PII; as owner → 200; initiate with PhonePe unconfigured → 503 (no gateway call); old customer build without login → 401 | PASS |
| | *A real PhonePe sandbox payment was not run (not authorized; no sandbox credentials here)* | verify on staging |
| **Guest order tracking** | legacy guest order + guest token → 200; guest room gets the live update; guest gets nothing of other orders | PASS |
| 3 **Admin order management** | `order:new` (+ legacy `order-approval-request`), `kot:created` (+ legacy `kot-print`); live list shows DELIVERED; **old admin build** `/dashboard` unchanged; new `/dashboard/counts` agrees with it | PASS |
| **Waiter order updates** | `order:new`; accept 200 → PREPARING; READY seen live; SERVED 200; list endpoint 200 | PASS |
| **Chef kitchen workflow** | `kot:created` + `order:status_changed` with no customer phone; board lists PREPARING; READY 200 | PASS |
| **Printer integration** | print-service socket gets `kot:created` with jobId and items; `get-queue` lists it; PRINTING→PRINTED → staff get `kot:status_changed`; a printed job leaves the queue (no reprint). `print-service` suite 129/129 | PASS |
| **Restaurant isolation** | two restaurants, two servers (`security-verify.mjs`): nothing crosses; B's admin can't read A's order | PASS (36/36) |
| **Socket.IO reconnection** | admin and customer sockets reconnect on their own; admin catch-up refetch contains the order placed while offline; staff apps survive a server restart without logging out (`session-ended.test.mjs`) | PASS |
| | customer order room after a reconnect: not re-joined (no live push; the page's 15 s poll recovers) | **KNOWN**: pre-existing, Phase 2 item R2, not a regression |

Deployment order (15 §B) confirmed compatible: **backend first** (all current frontends keep
working: new routes are additive, legacy staff events still sent, old admin uses the unchanged
`/dashboard`), **then customer**, **then admin / waiter / kitchen** (any order).

## 4. Test results (this step)

| Suite | Result |
|---|---|
| Backend `restaurant-server/test/*.test.js` | **81 files · 1,100 passed · 6 failed**: the same 6 baseline failures (`editAfterKitchen` ×1, `menuDescription` ×4, `menuStructure` ×1), unchanged since before Phase 1 |
| Payment suites (9 files) | 268 / 268 |
| `securityHardening.test.js` | 25 / 25 |
| `phase1Performance.test.js` | 16 / 16 |
| `benchmarks/compat-verify.mjs` | 33 pass / 0 fail / 1 known |
| `benchmarks/security-verify.mjs` | 36 / 0 (previous step; backend unchanged since) |
| `benchmarks/session-ended.test.mjs` | 19 / 19 (previous step; unchanged since) |
| Index rehearsal (`index-staging-run.mjs` + `index-diff.mjs`) | guards 3/3, build OK, plans as in §2.2 |
| print-service | 129 / 129 |
| Builds | admin, waiter, kitchen, customer: OK (customer rebuilt after this step's change) |
| Lint | 0 errors; 1 pre-existing warning (customer `OrderDetailPage.jsx`, an unchanged `useEffect`) |

Files changed in this step: `customer/src/pages/OrderDetailPage.jsx` (token moved from URL to
`sessionStorage`), `customer/index.html` (referrer meta), `restaurant-server/test/securityHardening.test.js`
(+3 tests), new `benchmarks/compat-verify.mjs`, `benchmarks/index-staging-run.mjs`, this document.
No backend source file changed in this step.

## 5. Remaining risks

1. **No staging exists.** Everything in §2–§3 is local. Real Firebase OTP, a real PhonePe sandbox
   payment, real devices/browsers and a real print-service machine have not been exercised against
   this build.
2. **Wildcard CORS origin** (pre-existing, §1). Low exploitability with header-only credentials,
   but not "only intended origins".
3. **Customer order room isn't re-joined after a reconnect** (pre-existing, Phase 2): live status
   pauses until the 15 s poll.
4. **Old installed customer PWA builds** show a generic error (not the login prompt) when logged
   out on an order page. No data is exposed.
5. **`missingDeclared` on the real staging/production databases is unknown.** Run `index-diff.mjs`
   (read-only) before each deploy.
6. The return token is visible to the customer-app host's access log and to PhonePe (PII-free
   status, 2 h, one order): accepted.

## 6. Production deployment checklist (for the separate approval)

- [ ] **Create a staging environment** (MDR-13): separate Atlas database (name containing
      "staging"), separate Render service, staging Firebase project or test numbers, PhonePe **sandbox**
      credentials. Then repeat §2.4 and the 15 §C smoke test on staging, including one PhonePe sandbox
      payment (return with and without login) and one real Firebase OTP login per role.
- [ ] Commit on a branch and review the diff (26 modified, 7 new files + docs).
- [ ] Re-run: backend suite (expect 1,100 / 6 with the known six), `security-verify`,
      `session-ended`, `compat-verify`, the four builds, admin lint.
- [ ] Step 0 facts (09 §5): Render region/plan/instances, Atlas region/tier, `rtt-probe.mjs` from the Render shell.
- [ ] Production `index-diff.mjs` (read-only), output reviewed (`missingDeclared` empty or accepted).
- [ ] Deploy in order: backend → smoke test (15 §C) → customer → admin / waiter / kitchen → staff reload.
- [ ] Production index **only with its own approval**, via the mongosh commands in 16 §6
      (`index-staging-run.mjs` deliberately refuses non-staging database names).
- [ ] Rollback plan ready (15 §D): Render rollback; frontends redeploy previous build; index
      `dropIndex` if built.

## 7. Recommendations (not implemented)

* **CORS allowlist**: `origin: [CLIENT_URL, CUSTOMER_FRONTEND_URL, <admin>, <waiter>, <kitchen>, <delivery>]`
  plus LAN origins in LOCAL mode, for both Express and Socket.IO. It needs the real origin list,
  and one environment variable (e.g. `ALLOWED_ORIGINS`), so it is a production environment change:
  separate approval.
* **Staging**: see §6 (first item). It also closes RSK-17.
