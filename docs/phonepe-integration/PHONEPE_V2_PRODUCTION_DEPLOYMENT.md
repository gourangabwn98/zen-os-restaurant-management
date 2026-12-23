# PhonePe V2 (Standard Checkout) — Production Deployment Guide

Status 2026-12-23: **code complete against PhonePe's published V2 documentation and tested with MOCKED responses only. Not verified against the real PhonePe Sandbox or Live system. Do not call it live-ready until §8 is done.**
V1 (salt key) remains a separate, supported configuration — see §9.

Sources (developer.phonepe.com, read 2026-12-23): *Authorization*, *Create Payment*, *Order Status*, *Webhook Handling*, *Initiate Refund* (covers refund status), *UAT Checklist*, Node backend SDK webhook pages. Where the docs are silent or inconsistent this guide says so.

## 1. Confirmed endpoints (as documented)

| Purpose | Method | SANDBOX | PRODUCTION |
|---|---|---|---|
| Access token | POST (form-encoded) | `https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token` | `https://api.phonepe.com/apis/identity-manager/v1/oauth/token` |
| Create payment | POST | `https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay` | `https://api.phonepe.com/apis/pg/checkout/v2/pay` |
| Order status | GET | `…/pg-sandbox/checkout/v2/order/{merchantOrderId}/status?details=false` | `…/apis/pg/checkout/v2/order/{merchantOrderId}/status?details=false` |
| Refund | POST | `…/pg-sandbox/payments/v2/refund` | `https://api.phonepe.com/apis/pg/payments/v2/refund` |
| Refund status | GET | `…/pg-sandbox/payments/v2/refund/{merchantRefundId}/status` | `…/apis/pg/payments/v2/refund/{merchantRefundId}/status` |

These are exactly the constants in `services/paymentService.js` (`PHONEPE_V2_HOSTS`); `PHONEPE_ENV` picks the column (`SANDBOX`/`UAT` or `PRODUCTION`/`PROD`/`LIVE`; anything else disables the gateway — it never guesses).

## 2. Authentication
- Token: `client_id`, `client_version`, `client_secret`, `grant_type=client_credentials`, `Content-Type: application/x-www-form-urlencoded`.
- Response: `access_token`, `token_type: "O-Bearer"`, `issued_at`, `expires_at` (epoch; seconds in PhonePe's samples — milliseconds are also accepted).
- Calls send `Authorization: O-Bearer <access_token>`.
- Handling: cached in memory until 5 minutes before `expires_at` (PhonePe says 3–5 min; "do not call the token API before every request"), one in-flight refresh shared by concurrent callers, a `401` drops the token and retries once. The secret is never logged or put in an error message.
- `X-MERCHANT-ID` is documented as mandatory only for **partner** integrations; it is not sent.

## 3. Create payment and status
- Body: `merchantOrderId` (≤63, `A-Z a-z 0-9 _ -`; ours is `T` + 12 hex + time + 6 random), `amount` (paise, **min 100**; ours is recomputed from the server's order total — orders under ₹1 are refused before any call), `expireAfter` (900 s, inside PhonePe's 300–3600), `paymentFlow {type: PG_CHECKOUT, merchantUrls.redirectUrl}`. No currency field exists in the request; no callback URL (the webhook is configured in the dashboard).
- The returned `redirectUrl` is used exactly as received.
- Status: root `state` is authoritative (`COMPLETED`→paid, `FAILED`, `PENDING`; anything else is treated as PENDING, never as paid). Extra validation we add: amount must equal the attempt **and** the current bill; a `currency`, if present, must be INR; a `merchantOrderId`, if echoed, must be the one asked for; a root `COMPLETED` whose reported attempts explicitly contain no `COMPLETED` is treated as PENDING (fail closed).
- Polling follows PhonePe's UAT schedule: first check ~22 s after initiation, then every 3 s (to 55 s), 6 s (to 115 s), 10 s (to 175 s), 30 s (to 235 s), then every minute until a final state or the order's lifetime + 5 min, after which the attempt is `EXPIRED` (an Admin re-check or a late webhook still applies). The background tick runs every 10 s under V2. The customer app additionally polls right after returning from PhonePe.

## 4. Webhook
- URL: `POST https://<your-api-host>/api/payments/phonepe/webhook` — HTTPS only (PhonePe requirement).
- Auth (dashboard option "username + password"): PhonePe sends `Authorization: SHA256(username:password)`. We compute the lowercase-hex SHA-256 of `username:password` and compare in constant time. **The docs do not state the digest encoding**; PhonePe's own SDK sample value is 64 hex characters, which is what we accept. The HMAC option (`x-phonepe-checksum-key-id` / signature) is not implemented — choose username + password in the dashboard.
- Events handled: `checkout.order.completed`, `checkout.order.failed`, `pg.refund.completed`, `pg.refund.failed` (the four in PhonePe's REST table) and `pg.refund.accepted` (appears only in the Node SDK enum). The legacy `pg.order.completed|failed` names are also accepted (harmless). Everything else is acknowledged and ignored. The deprecated `type` field is ignored; only `event` counts. Unknown extra fields are tolerated.
- **The body is never trusted for the outcome.** It only says *which* order or refund to look at; the result is read from the Order Status / Refund Status API (PhonePe's own checklist: on any doubt, use the status API). The verification call is limited to 3 s so we answer inside PhonePe's 3–5 s window; if PhonePe is slow or down we answer 503 and PhonePe redelivers (everything is idempotent).
- Refund webhooks: only the CARD sample carries `merchantRefundId`; the UPI/net-banking samples carry only `originalMerchantOrderId` + `refundId`. We handle both (the second form re-checks the open refunds of that payment). A refund created directly in PhonePe's dashboard cannot be matched without our refund id and is acknowledged only; mark it in Admin.
- Not documented by PhonePe: retry schedule/count, event ordering. Duplicates are documented as possible and are handled.
- PhonePe lists its outbound IPs (103.116.34.16/29, 103.116.32.16/29, 103.116.33.8/30, 103.116.33.136/30, 103.243.35.242). We do **not** enforce them (behind Render's proxy the source address needs care); optional hardening later.

## 5. Refunds
- `POST …/payments/v2/refund` body `{merchantRefundId (≤63, unique), originalMerchantOrderId, amount (paise, ≥100, ≤ original)}` → `{refundId, amount, state: PENDING}`.
- Status states: `PENDING`, `CONFIRMED`, `COMPLETED`, `FAILED` (CONFIRMED is only in the UAT checklist; we treat it as in progress). Both the webhook **and** the Refund Status API are mandatory per PhonePe; we use both (webhook triggers a status read; the tick re-polls open refunds).
- Safeguards: admin-only, full amount, one live refund per payment (unique index), no second refund while one is PENDING/CONFIRMED, FAILED allows a new refund with a new id, status `originalMerchantOrderId` must match, an Admin refund reported COMPLETED for a different amount is not recorded as done.
- Not documented: behaviour on a repeated `merchantRefundId`, refund time limits, partial/multiple refund rules → **verify in Sandbox**.

## 6. Render environment variable names (set in the Render dashboard — values are never in the repo)

| Variable | SANDBOX / staging | PRODUCTION |
|---|---|---|
| `NODE_ENV` | `production` | `production` |
| `PHONEPE_API_VERSION` | `V2` | `V2` |
| `PHONEPE_ENV` | `SANDBOX` | `PRODUCTION` |
| `PHONEPE_CLIENT_ID` | sandbox key | live key |
| `PHONEPE_CLIENT_SECRET` | sandbox secret | live secret |
| `PHONEPE_CLIENT_VERSION` | from dashboard (usually `1`) | from dashboard |
| `PHONEPE_WEBHOOK_USERNAME` | you choose | you choose (different pair) |
| `PHONEPE_WEBHOOK_PASSWORD` | long random | long random (different) |
| `PUBLIC_API_URL` | `https://<staging-api>` | `https://<prod-api>` |
| `CLIENT_URL` | **one** URL: staging customer app | **one** URL: production customer app |
| `CUSTOMER_FRONTEND_URL` | staging customer app | production customer app |
| `MONGO_URI`, `JWT_SECRET`, `TZ`, `FIREBASE_*` | **staging-only values** | production values |

Not used by V2: `PHONEPE_MERCHANT_ID`, `PHONEPE_SALT_KEY`, `PHONEPE_SALT_INDEX`. `PUBLIC_API_URL` is only consumed by V1's callback URL, but keep it set. Boot-time `securityCheck` prints (names only) missing variables, a weak webhook password, a missing client version, and a SANDBOX env under `NODE_ENV=production` (expected on staging).
Sandbox and live credentials are different sets; **never put live keys in staging**, and rotate any secret that has been pasted into chat or a ticket.

## 7. PhonePe dashboard configuration (done by you in the PhonePe dashboard — not by this code)
1. Developer Settings → copy Client ID / Secret / Version for the right mode (Test Mode on = sandbox).
2. Webhooks → create: URL above, **username + password**, the five events in §4, description "Hotel Khoai - PhonePe Payment Webhook". Separate webhook entries for Test and Live.
3. Ask PhonePe to allow your customer-app domain(s) for the redirect (to avoid an "Internal Security Block").
4. Share the UAT webhook URL with PhonePe's integration team (their UAT checklist step).

## 8. Needs PhonePe Sandbox verification (mocks cannot prove these)
1. Token request/response exactly as documented (host, `expires_at` units, `O-Bearer`).
2. `Create Payment` accepted with our body; the hosted checkout opens from `redirectUrl`; the return URL lands on `/order/<id>?payment=phonepe`.
3. **Webhook `Authorization` digest encoding** — compare the first real delivery with `SHA256(username:password)` hex.
4. Real webhook payloads for every event incl. refund variants (`event` key present? `merchantRefundId` present?), delivery speed vs the 3–5 s window, retry behaviour.
5. Status API response shape for COMPLETED / FAILED / PENDING on UPI intent, QR, card, net banking (`paymentDetails[].state`, `currency`).
6. Failed / abandoned / expired payments; the order lifetime (`expireAfter`) vs our pay-first deadline.
7. Refund create/status/webhook; duplicate `merchantRefundId`; partial refund rules; refund after cancellation.
8. Timeouts: slow status API against the 3 s webhook bound.
9. The PhonePe UAT checklist items (polling schedule, token handling, refund + status).

## 9. V1 stays available
`PHONEPE_API_VERSION` unset (or `V1`) = the salt-key integration, untouched: `/pg/v1/pay`, `/pg/v1/status`, signed callback on `/api/payments/phonepe/callback`, `PHONEPE_MERCHANT_ID` + `PHONEPE_SALT_KEY` + `PHONEPE_SALT_INDEX`. Under V1 the V2 webhook route answers 503 and V2 variables are ignored (with a boot warning). Switching versions is an env change + restart; in-flight payments of the other version are reconciled only by the version that is active, so switch when no payment is pending. Do not run V1 and V2 credentials together on one deployment.

## 10. Go-live checklist (summary)
Sandbox: §8 all green → freeze. Live: live credentials in Render; new live webhook (new password); one small real payment and one real refund; confirm the new MongoDB indexes exist on Atlas; paid Render plan (no cold start); watch `[phonepe-webhook]` logs and the Admin → Invoices → Payment review tab for the first day. See `PHONEPE_PRODUCTION_READINESS.md` and `PAYMENT_RECONCILIATION.md`.
