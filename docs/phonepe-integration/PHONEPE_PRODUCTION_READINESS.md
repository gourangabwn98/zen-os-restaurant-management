# PhonePe Production Readiness — Hotel Khoai

Status date: 2026-12-23. **Verdict: ready for SANDBOX testing once PhonePe credentials exist; NOT ready for production.**
Everything below marked ✅ is verified by automated tests against **mocked** PhonePe responses and an in-memory database. Nothing has been run against the real PhonePe sandbox, a real MongoDB, or with real money.

Version: **V1 (salt key + `X-VERIFY`) is the default and unchanged.** V2 (OAuth + webhook) exists but is off unless `PHONEPE_API_VERSION=V2`. See `PAYMENT_RECONCILIATION.md` for the recovery workflows and states.

## Audit items P0 / P1 — status

| # | Item | Status | Evidence |
|---|---|---|---|
| P0-1 | Multiple payment attempts kept separately; old attempt succeeding after a retry; duplicate successful payments | ✅ Fixed | `PaymentAttempt` collection; `paymentReconciliation.test.js` (attempts, old-attempt, duplicate, cash-then-PhonePe) |
| P0-2 | Payment after cancellation | ✅ Fixed | Order stays `CANCELLED`, flagged `LATE_PAYMENT`, never promoted; visible in Admin; refund/resolve workflow |
| P1-3 | `.env.example` + `securityCheck.js` | ✅ Fixed | V2 variables documented (commented out); warnings by name only; V1 default; `securityCheck.test.js` |
| P1-4 | Refund management | ⚠️ Built, **unverified against PhonePe** | Admin-only full refund, one live refund per payment (unique index), status read from PhonePe, V2 refund webhook. V1/V2 refund request shapes not exercised on the sandbox |
| P1-5 | Callback error handling | ✅ Fixed | 400 invalid · 200 handled/unknown · **500 on our failure** so PhonePe retries; redelivery idempotent and finishes promotion |
| P1-6 | Pending-payment reconciliation (all orders), back-off, limit | ✅ Fixed | `runPaymentReconTick`: atomic claim, 30 s × 2ⁿ capped 15 min, 12 checks then `EXPIRED` |
| P1-7 | Admin re-check | ✅ Fixed | Admin/Manager only; verifies with PhonePe; records who. Reachable for any unpaid order whose payment is unconfirmed through the **Payment review** tab (not only from the invoice list). Verified in a browser against a mocked backend |
| P1-8 | Amount mismatch visible + safe resolution | ✅ Fixed | **Payment review** tab lists it even when the order is unpaid and not served; panel shows expected vs received; order never paid/promoted; refund or "Mark reviewed" with note. Verified in a browser against a mocked backend |

## Checklist

| Item | Status | Notes |
|---|---|---|
| API credentials verified | ❌ Not done | No `PHONEPE_*` values in the backend `.env` |
| Merchant ID verified | ❌ Not done | Callbacks/webhooks carrying a different `merchantId` are ignored (✅ tested) |
| Correct environment selected | ✅ code / ❌ config | `utils/phonePeEnv.js` fails closed; set `PHONEPE_ENV` explicitly |
| Webhook/callback URL publicly reachable over HTTPS | ❌ Unverified | Host `zen-os-backend.onrender.com` is inferred from commented frontend config. Set `PUBLIC_API_URL` |
| Authentication | ✅ mocked | V1 `X-VERIFY` constant-time; V2 `Authorization` digest (**encoding unconfirmed by PhonePe**) |
| Payment status verification | ✅ mocked | V1 callback = checksum-verified body; V2 = always re-read from status API; poll/tick/Admin re-check use the signed status API |
| Amount + order-id verification | ✅ | Attempt amount, current bill total, merchant id; mismatches never PAID |
| Duplicate delivery protection | ✅ | Atomic conditional updates; final states are no-ops |
| Out-of-order / delayed | ✅ | A FAILED never un-pays; a late SUCCESS after FAILED/EXPIRED still applies |
| MongoDB updates | ✅ fake DB / ❌ real DB | Two new collections + `payment.paidAttemptId` + `paymentRecon`. Indexes (unique attempt id, unique live-refund key) are created by Mongoose on first start — **check they built on Atlas** |
| Failed payment handling | ✅ | Order stays payable by cash/retry |
| Refund handling | ⚠️ | See P1-4. Full refunds only |
| PhonePe outage | ✅ | Callback/webhook 5xx → redelivery; tick/re-check back off; customer poll reports unpaid, never assumes success |
| Browser closed after paying | ✅ | Tick re-checks **every** pending attempt (pay-first or not) |
| Sandbox testing completed | ❌ Not done | Run `PHONEPE_DASHBOARD_WEBHOOK_SETUP.md` §4 plus: retry-then-old-attempt-pays, late payment after cancel, duplicate, mismatch, refund |
| Frontend secrets | ✅ | No PhonePe secret in any frontend source |

## V2 production compatibility audit (2026-12-23)
Checked against PhonePe's published V2 docs (see `PHONEPE_V2_PRODUCTION_DEPLOYMENT.md`). Verified by **mocked** tests only (`phonePeV2Integration.test.js`); every row below still needs a Sandbox run.

| Area | Code vs docs | Notes |
|---|---|---|
| Sandbox / production hosts, token path | ✅ matches | token host differs from API path in production (`identity-manager`) |
| OAuth token, caching, expiry, 401 retry | ✅ | refreshed 5 min before `expires_at`; single flight; secret never logged |
| Create payment | ✅ + hardened | ₹1 minimum enforced; `expireAfter` 900 s; `redirectUrl` used as received |
| Order status validation | ✅ + hardened | amount, currency, echoed merchantOrderId, COMPLETED-without-COMPLETED-attempt (fail closed) |
| Webhook auth | ⚠️ encoding unconfirmed | `SHA256(username:password)` lower-case hex, constant-time; docs do not state the encoding |
| Webhook events/payload | ✅ | 4 documented events + `pg.refund.accepted`; refund variants without `merchantRefundId` handled; body never trusted |
| Webhook 3–5 s window | ✅ bounded | verification call capped at 3 s; 503 → redelivery |
| Refund create/status/webhook | ⚠️ unverified | identity + amount checks; duplicate-id behaviour undocumented |
| Polling schedule (UAT) | ✅ | 22 s first check, 3/6/10/30/60 s; 10 s background tick under V2 |
| Unpaid / pending / failed never reach the kitchen | ✅ tested | only a verified COMPLETED reaches "awaiting confirmation"; staff still accept |
| Attempts, late, duplicate, mismatch safeguards | ✅ preserved under V2 | |
| V1 as a separate configuration | ✅ | tested (`phonePeV2Integration` + existing V1 suites) |
| Real PhonePe behaviour | ❌ not verified | needs Sandbox, then Live |

## Remaining risks
0. **Verified so far (pre-sandbox, 2026-12-23):** the two unique-index sets build on a real local MongoDB and reject duplicates (incl. 4 concurrent refunds → 1 wins); the Admin screens were exercised in a browser against the real controllers/RBAC with a mocked PhonePe. **Not** verified: indexes on Atlas, anything against real PhonePe.
0b. Admin polish still open: no loading indicator and no retry button on the PhonePe panel, a long hint can squeeze the payment row on admin's desktop view, resolved reviews keep a red border.
1. **Unverified against the real gateway** — the biggest one. Treat the first sandbox run as testing, not confirmation.
2. **Refund requests** (V1 `/pg/v1/refund`, V2 `/payments/v2/refund`) are built from PhonePe's documentation, not exercised. A refund left `REQUESTED` after a timeout needs an Admin to click *Check status*.
3. **V2 webhook auth digest** encoding unconfirmed.
4. Customer app still shows a generic message while a payment is pending/under review (no dedicated "under review" screen).
5. Render free-tier cold starts can exceed PhonePe's callback timeout (the callback is then redelivered, which is safe).
6. Partial refunds are not supported.

## Before going live
1. Credentials (V1 salt key *or* V2 client id/secret), sandbox first.
2. Sandbox run of every scenario above; one small real payment **and** one real refund in production before opening to customers.
3. Confirm the V2 webhook digest encoding with a real delivery (if using V2).
4. Confirm the new MongoDB indexes exist.
5. Paid backend plan (no cold starts); `PUBLIC_API_URL` set.
