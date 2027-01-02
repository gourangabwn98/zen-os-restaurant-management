# 14 — Pre-production security hardening report

Date: 2027-01-02. Builds on Phase 1 (10–13); completed work was not repeated. **Not committed,
pushed or deployed. No production database, index, PhonePe or Firebase configuration, or
environment variable was touched. No dependency installed.** All results are **[LOCAL]**
(synthetic data, throwaway in-memory MongoDB).

## 1. Security issues fixed

| # | Issue | Before | After |
|---|---|---|---|
| H1 | `GET /api/orders/:id` with **no token** returned the full order, with the populated customer name, phone and email | 200 + full document | **401 `ORDER_LOGIN_REQUIRED`**, no order data |
| H1b | Same soft check on `GET /api/payments/phonepe/status/:id` (triggers a live PhonePe query) and `POST /api/payments/phonepe/initiate` (creates a payment attempt) | anyone with an order id | owner / staff / guest token; status also accepts the new payment-return token (restricted response) |
| H2 | A customer replaying **another** customer's idempotency key received that customer's order | 200 + their order | **409 `IDEMPOTENCY_KEY_CONFLICT`**, no order data, no order created |
| H3 | Deactivated staff: the server ended the socket, but no app handled it (the live feed just stopped; the kitchen in cloud mode never logged out) | silent | Admin, Waiter and Kitchen apps log out cleanly with a message |
| H4 | New index would be auto-built by Mongoose on deploy | schema declaration | manual index (`config/manualIndexes.js`), never built by a deploy (16) |

## 2. API access rules (after)

### `GET /api/orders/:id`: full order (`services/orderService.js assertCanViewOrder`)

| Caller | Result |
|---|---|
| admin, manager, waiter (staff) | 200, any order **in this restaurant's database** (one DB per restaurant, CLAUDE.md rule 1; another restaurant's server answers 404) |
| logged-in customer, own order | 200 |
| logged-in customer, someone else's order | 403 |
| chef, delivery rider, inventory manager | 403 (unchanged: chefs use `/api/kitchen/*`, riders `/api/delivery/*`) |
| no login + valid `x-guest-order-token` for **this** order | 200 (legacy guest tracking preserved; token is a 12 h order-scoped JWT) |
| no login + wrong / expired / other-order / login JWT as guest token | 403 |
| no login, no token (or only a payment-return token) | **401 `ORDER_LOGIN_REQUIRED`** |

### `GET /api/payments/phonepe/status/:orderId`: restricted response

All of the above, **plus** no login + a valid `x-payment-return-token` for this order → 200.
The response was already PII-free and is unchanged: `status, paymentStatus, paymentMethod,
paymentState, displayState, canRetry, orderNumber, total, paymentDeadline, paymentReference`
(tests assert that exact key set). A logged-in *other* customer stays 403 even with a return token.

### `POST /api/payments/phonepe/initiate`

Same rules as `GET /api/orders/:id`. The return token is **not** accepted (starting a payment
needs the real owner). Unauthenticated → 401 before any gateway call.

### Payment-return token (`utils/guestOrderToken.js`)

* Format `"<exp base36>.<HMAC-SHA256>"`, ≈ 50 chars. The key is derived from `JWT_SECRET`
  with a fixed label, so it can't be confused with a login or guest JWT. Bound to one order id.
  **Expires after 2 h.** Constant-time comparison.
* Added **only** to the PhonePe redirect URL built in `controllers/paymentController.js`:
  `…/order/:id?payment=phonepe&rt=<token>`. `services/paymentService.js` is unchanged; the URL is
  passed through to PhonePe exactly as before.
* It is not proof of payment. Payment state still comes only from the checksum-verified PhonePe
  status / callback (`applyPhonePeResult`).
* CORS: `x-payment-return-token` added to `allowedHeaders` (preflight verified, otherwise browsers
  would block the poll).
* Customer app: the order page passes `rt` to the status poll. If the order itself answers 401, it
  shows a restricted view: the server-reported payment outcome (no items, name or phone) plus
  "Log in to see your order", which returns to the same page after login.

## 3. Idempotency changes

**Inspected first.** The key is stored on `Order.idempotencyKey` (client-generated:
ms timestamp + ~41 random bits). Uniqueness comes from the partial unique index
`idempotencyKey_str_unique` (`{ $type: "string" }`), global per database. Lookup:
`idempotencyKeyFilter` (Phase 1). Guest checkout is already disabled server-side: `placeOrderTx`
requires a login, so every order carries `user`. Payment attempts have their own idempotency
(`PaymentAttempt.merchantTransactionId` unique; `applyPhonePeResult` atomic), separate from order
placement.

**Change** (`services/orderService.js assertSameOrderRequester`): a replay (the pre-insert lookup
*or* the post-11000 race lookup) returns the original order **only if `order.user` equals the
requesting user**. Otherwise → 409 `IDEMPOTENCY_KEY_CONFLICT` with no order data.

* **No schema, index or stored-key change.** No migration; keys already in flight at deploy time
  behave identically for their owner.
* Duplicate protection is **not weakened**. The unique index still lets only one order exist per
  key, whoever sends it. A foreign replay can neither read it nor create a second one.
* Restaurant scope: one database per restaurant. The same key in two restaurants gives two
  independent orders (tested).
* Staff are treated like everyone else: a replay belongs to the identity that placed it. Staff can
  still open any order normally.
* The 409 path is practically unreachable for honest clients (a collision needs the same
  millisecond plus the same 41 random bits); the cart page creates a new key when it is reopened.

## 4. Session termination (Admin / Waiter / Kitchen)

New identical `src/services/sessionEnd.js` in the three apps (framework-free, unit-tested). Wired
in each `socketService.js`, and the existing REST interceptors now call the same function:

| Trigger | Admin | Waiter | Kitchen |
|---|---|---|---|
| socket `auth:session_ended` (deactivation, revoked LOCAL PIN session) | ✔ | ✔ | ✔ |
| socket `connect_error` that is an **auth refusal** (account inactive, invalid/expired/malformed token, user not found, revoked/expired LOCAL session) | ✔ | ✔ | ✔ |
| REST `ACCOUNT_INACTIVE` | ✔ (as before) | ✔ (as before) | ✔ **now also in cloud** |
| REST `SESSION_EXPIRED` | ✔ (as before) | ✔ (as before) | LOCAL only (unchanged deliberately; the board's cloud behaviour wasn't in scope) |

Effects, once per page: stop the socket (no reconnect loop), remove the login (token and user),
clear this login's offline saved data (IndexedDB), show *"Your account has been deactivated…"* /
*"Your session has expired…"*, redirect to `/login` after 1.2 s. The full page load drops all
in-memory caches, and the login page shows the message again (it survives the reload via
`sessionStorage`). Network errors, server restarts and database hiccups are **not** auth refusals,
so active sessions reconnect as before (tested with a real server restart). Already on `/login`,
nothing happens (no loop).

## 5. Files changed in this step

| File | Change |
|---|---|
| `restaurant-server/services/orderService.js` | strict `assertCanViewOrder`; new `assertCanViewPaymentStatus`; `assertSameOrderRequester` on both replay paths |
| `restaurant-server/utils/guestOrderToken.js` | payment-return token sign/verify; header comment updated |
| `restaurant-server/controllers/paymentController.js` | status uses `assertCanViewPaymentStatus`; redirect URL carries `rt` |
| `restaurant-server/controllers/orderController.js` | `getOrderById` error includes `code` |
| `restaurant-server/server.js` | CORS allows `x-payment-return-token` |
| `restaurant-server/config/getModels.js` | Phase 1 index declaration removed, with a pointer comment |
| `restaurant-server/config/manualIndexes.js` (new) | manual index spec |
| `customer/src/pages/OrderDetailPage.jsx`, `customer/src/services/paymentService.js` | `rt` on the status poll; restricted "log in" view |
| `{admin,waiter,kitchen}/src/services/sessionEnd.js` (new), `…/socketService.js`, `…/api.js`, `…/pages/LoginPage.jsx` | session-end handling |
| tests (new) | `test/securityHardening.test.js` (22), `docs/performance-audit/benchmarks/session-ended.test.mjs` (19), `benchmarks/index-diff.mjs` (read-only tool) |
| tests (updated, see §6) | `test/placeOrderIdempotency.test.js`, `test/menuOrderPerf.test.js`, `test/phase1Performance.test.js`, `benchmarks/security-verify.mjs`, `benchmarks/bench.mjs` |

## 6. Test changes, disclosed

No assertion was deleted or weakened. Three kinds of edits:

1. **Fixture correction, 3 tests** (`placeOrderIdempotency` ×2, `menuOrderPerf` ×1): their fake
   "already stored" order had no `user`, which a real order always has (`user: req.user._id`). With
   the new ownership rule, those replays failed. Each fixture now carries the user who is retrying.
   The assertions ("returns the original, no second insert") are byte-identical.
2. **Requirement change, 2 of my own Phase 1 tests** (`phase1Performance`):
   * the "global key" test asserted that another customer **receives** the original order, the
     very behaviour this step removes. It now asserts 409 without the order, and still asserts
     exactly one order exists;
   * the "index declared on the schema" test now asserts the opposite (not auto-declared, in the
     manual spec), builds the index by hand, and keeps the query-plan assertion.
3. `security-verify.mjs`: the former OPEN check is now a strict check; 7 checks added.

## 7. Payment compatibility verification

| Area | Status |
|---|---|
| `services/paymentService.js`, `paymentReconService.js`, `payFirstService.js`, `PaymentAttempt`/`PaymentRefund` models, callback/webhook routes | **unchanged** (`git diff` empty for those files) |
| Callback `POST /api/payments/phonepe/callback` and webhook | unaffected: server-to-server, authenticated by X-VERIFY / webhook auth, never used `assertCanViewOrder` |
| Return flow, logged-in customer (the normal case, since guest ordering is off) | unchanged: owner access |
| Return flow without the login | new: restricted status via `rt`, then "log in" |
| Payments started **before** the deploy | their redirect URL has no `rt` and works as before for a logged-in customer; a logged-out return gets the "log in" view (no data exposed) |
| Pay-first replay (payment retry) | same owner → same AWAITING_PAYMENT order, no second order, no payment attempt created (tested) |
| Payment test suites | **268 passed, 0 failed** (paymentLogic 29, paymentModes 30, paymentReconciliation 63, phonePeV2Integration 57, phonePeWebhook 33, phonePeEnv 22, payFirst 16, paymentBeforeComplete 10, splitPayment 8), identical to baseline |

## 8. Test results

| Suite | Result |
|---|---|
| Backend `restaurant-server/test/*.test.js` | **81 files, 1,097 passed, 6 failed** |
| The 6 failures | the **same 6 baseline failures** as before Phase 1, by name: `editAfterKitchen` ×1 ("a manager can do it too (READY)…"), `menuDescription` ×4 (description field), `menuStructure` ×1 ("customers see only available items…"). Pre-existing, unrelated, untouched |
| Progression | baseline 1,059 ✓ / 6 ✗ → Phase 1 1,075 / 6 → **now 1,097 / 6** (+22 `securityHardening`) |
| New `securityHardening.test.js` (real replica set, 2 restaurants) | **22 / 22** (access rules for every role, return token, idempotency: same-customer, different-customer, staff, network retry, concurrency ×2, two restaurants, keyless, payment retry) |
| `phase1Performance.test.js` | 16 / 16 |
| Session end `session-ended.test.mjs` (unit ×3 apps + real server) | **19 / 19** (manager in the Admin app, waiter, chef deactivated live; admin and a second waiter unaffected; server restart logs nobody out) |
| Real-server security `security-verify.mjs` (2 restaurants, every role) | **36 pass / 0 fail / 0 open** (Phase 1: 28 / 0 / 1) |
| print-service `npm test` | 129 / 129 |
| Builds: admin, waiter, kitchen, customer | all OK |
| Lint | admin `eslint` exit 0. Waiter, kitchen, customer have no ESLint config; their changed files were linted with the admin config: 0 errors, 1 pre-existing warning (`customer/OrderDetailPage.jsx`, an unchanged `useEffect` dependency list) |

## 9. Remaining risks

1. **Not tested in a real browser or device.** Builds, unit tests and Node socket clients only. The
   customer restricted view, the login redirect and the session-end toasts should be clicked through
   on staging (15 has the checklist).
2. **Old installed customer PWA builds** (before this change) show a generic "Couldn't load this
   order" instead of the login prompt when not logged in, until they update. No data is exposed
   either way.
3. **The `rt` token is in a URL**: browser history, screenshots. It grants only the PII-free
   payment status, for one order, for 2 h. Cross-origin requests send only the origin by default
   (`strict-origin-when-cross-origin`), so the query isn't leaked via Referer.
4. **Kitchen in cloud mode** still doesn't log out on `SESSION_EXPIRED` (by design, pre-existing).
   Deactivation now does.
5. **JWTs aren't revocable** beyond status checks: a deactivated user is blocked by the `status`
   check on every request/handshake, but a stolen *active* token stays valid until expiry (30 d).
   Pre-existing, out of scope.
6. **`missingDeclared` indexes in production are unknown**: any index declared in a schema but
   missing in production will be built by Mongoose at the next start (pre-existing behaviour). Run
   `index-diff.mjs` first (16 §2).
