# PhonePe Dashboard — Webhook Setup (Hotel Khoai)

> Full V2 reference (endpoints, auth, events, Render variables, Sandbox checklist): **`PHONEPE_V2_PRODUCTION_DEPLOYMENT.md`**. This page is only the dashboard form.

> **Applies only to Standard Checkout V2** (`PHONEPE_API_VERSION=V2`).
> The code that was already in the repo is **V1** (salt key). V1 needs **no dashboard webhook**; it sends its callback URL with every payment request. V2 is switched on only by the env var below, so V1 keeps working until you opt in.
> Requires V2 credentials (Client ID / Client Secret) from PhonePe. Salt-key credentials will not work with V2.

## 1. Values to enter

| PhonePe Dashboard Field | Exact Value |
|---|---|
| Webhook URL | `https://zen-os-backend.onrender.com/api/payments/phonepe/webhook` — **NEEDS USER INPUT to confirm**: the host is taken from the (commented-out) `VITE_API_URL` lines in `customer/.env` and `admin/.env`. `PUBLIC_API_URL` is empty in the backend `.env` and no deploy file exists, so the live host could not be verified. If your real API host differs, use `https://<your-api-host>/api/payments/phonepe/webhook`. Must be public HTTPS. |
| HTTP method | `POST` (fixed by the route, `routes/paymentRoutes.js`) |
| Authentication Type | Username + Password (PhonePe sends `Authorization: SHA256(username:password)`). Do **not** choose the HMAC option; it is not implemented. |
| Username | **NEEDS USER INPUT** — choose it yourself, e.g. 8–20 letters/digits. Same value in `PHONEPE_WEBHOOK_USERNAME`. |
| Password | **NEEDS USER INPUT** — a long random string you generate. Same value in `PHONEPE_WEBHOOK_PASSWORD`. |
| Description | `Hotel Khoai - PhonePe Payment Webhook` |
| Active Events | `checkout.order.completed`, `checkout.order.failed`, `pg.refund.completed`, `pg.refund.failed` (the four in PhonePe's webhook reference; `pg.refund.accepted`, if your dashboard offers it, is also handled) |

Legacy `pg.order.completed|failed` names are not in PhonePe's current docs but are accepted if a dashboard still offers them (select one family, not both). Other events are acknowledged and ignored.

## 2. Backend `.env` (server only — never in a frontend `.env`)

```
PHONEPE_API_VERSION=V2
PHONEPE_ENV=SANDBOX            # PRODUCTION when going live
PHONEPE_CLIENT_ID=             # from Developer Settings
PHONEPE_CLIENT_SECRET=         # from Developer Settings
PHONEPE_CLIENT_VERSION=1       # as shown in Developer Settings
PHONEPE_WEBHOOK_USERNAME=      # = Dashboard username
PHONEPE_WEBHOOK_PASSWORD=      # = Dashboard password
PUBLIC_API_URL=https://zen-os-backend.onrender.com   # NEEDS USER INPUT: confirm host
CLIENT_URL=...                 # already set; customer app URL(s)
```
Restart the backend after editing. At boot, `securityCheck` prints (names only) which of these are missing.

## 3. Create the webhook in the dashboard

> Menu labels change between PhonePe releases; names below follow PhonePe's current docs. If yours differ, look for **Developer Settings → Webhooks**.

1. Sign in at `https://business.phonepe.com`.
2. **Sandbox first:** turn on **Test Mode**. The Webhooks entry is under **Developer Settings** (sidebar). Test and Live have **separate** webhook lists.
3. **Webhooks → Create Webhook.**
4. Enter the URL, username, password and description from §1.
5. Under events, tick the four events above.
6. **Save.**

## 4. Test delivery
1. With the sandbox env set and the backend restarted, place an Online-payment order in the customer app and pay with the PhonePe **Test App** (simulator) — success, then a failure, then an abandoned one.
2. Watch the backend log for lines starting `[phonepe-webhook]`:
   - `…verified SUCCESS applied` → order is PAID.
   - `rejected: authentication failed` → username/password differ between the dashboard and `.env`.
   - nothing at all → URL unreachable (check HTTPS, Render sleeping/free tier, the exact path).
3. PhonePe expects a 2xx. This endpoint answers 200 for handled/ignored events, 401 for bad auth, 400 for malformed bodies, and 503 only when PhonePe's own status API could not be reached (so PhonePe redelivers).

## 5. Webhook logs
Dashboard → **Webhooks** → the webhook → delivery/attempt log (where your account shows it) lists each attempt and the HTTP status your server returned. Cross-check with the `[phonepe-webhook]` lines in the backend log; no passwords or customer data are logged.

## 6. Sandbox → production
1. Get **Live** credentials (Developer Settings with Test Mode **off**) — never reuse sandbox ones.
2. In Live mode, create a **second** webhook with the same URL and a new password (use a different pair from sandbox).
3. Production backend env: `PHONEPE_ENV=PRODUCTION`, live Client ID/Secret, live webhook username/password. Remove sandbox values.
4. Do one small real payment and a refund before opening to customers (see `PHONEPE_PRODUCTION_READINESS.md`).

## 7. Known uncertainty (read this)
PhonePe's docs say `Authorization = SHA256(username:password)` but do not state hex vs base64. The code accepts **lowercase/uppercase hex**, with an optional `SHA256 ` prefix. If the first sandbox webhook is rejected with `authentication failed` while the credentials are right, capture the header (PhonePe's webhook log) and tell me — this is the one place that needs a real delivery to confirm.
