# PhonePe Payment Reconciliation & Recovery

How the backend keeps **money** and **orders** consistent when payments arrive late, twice, or not at all — and what an Admin does about it. Works with PhonePe **V1 (default)** and V2. Code: `services/paymentService.js`, `services/paymentReconService.js`, `controllers/paymentAdminController.js`.

## 1. Principles
- **Only a verified result moves money state.** V1: a checksum-verified callback or our own signed status call. V2: PhonePe's status API (a webhook body is never trusted). The browser returning from PhonePe proves nothing.
- **Money never moves an order's status.** A `CANCELLED` order stays `CANCELLED` and never reaches the kitchen, whatever PhonePe says. Recovery is a *review*, not a fulfilment.
- **Every write is an atomic conditional update**, so duplicate / racing callbacks, ticks and Admin re-checks are safe.

## 2. Data model
| Collection / field | Purpose |
|---|---|
| `PaymentAttempt` (new) | One row per PhonePe attempt: `merchantTransactionId` (unique), `amount` (paise asked), `paidAmount` (paise received), `state`, `role`, `phonepeTransactionId`, `checkCount`, `nextCheckAt`, `checkedBy` |
| `PaymentRefund` (new) | One row per refund: `merchantRefundId` (unique), `attemptId`, `amount`, `state`, `source`, `reason`, `requestedBy`, `activeKey` |
| `Order.payment` | Unchanged; mirrors the **latest** attempt. New `payment.paidAttemptId` = the attempt that settled the bill |
| `Order.paymentRecon` (new) | `reason`, `status`, `flaggedAt`, `attemptIds[]`, `resolvedBy/At`, `note` |

Existing orders need no migration: an order with only `Order.payment` keeps working, and its attempt row is created the first time anything touches it (retry, Admin re-check, refund).

## 3. States
**Attempt `state`:** `PENDING` → `SUCCESS` · `FAILED` · `AMOUNT_MISMATCH` · `EXPIRED` (gave up polling after 12 checks; a later verified success still applies).
`SUCCESS` and `AMOUNT_MISMATCH` are final. `FAILED` may still become `SUCCESS` (money really was taken); nothing ever un-pays.

**Attempt `role`** (what the payment turned out to be): `PRIMARY` settled the bill · `DUPLICATE` paid an already-paid bill · `LATE` paid a cancelled order · `MISMATCH` wrong amount.

**`paymentRecon.reason`:** `LATE_PAYMENT`, `DUPLICATE_PAYMENT`, `AMOUNT_MISMATCH` (the first one to occur is kept; later issues add their attempt ids).
**`paymentRecon.status`:** `OPEN` → `REFUND_REQUESTED` → `REFUNDED`, or `OPEN`/`REFUNDED` → `RESOLVED` (Admin note). A failed refund returns it to `OPEN`.

**Refund `state`:** `REQUESTED` (saved, PhonePe not yet confirmed) → `PENDING` → `COMPLETED` | `FAILED`. Final states never change.

## 4. What happens when…
| Situation | Result |
|---|---|
| Customer retries, then the **older** attempt pays | Matched by attempt id; amount verified against the attempt **and** the bill; order `PAID`, `paidAttemptId` = the older attempt. Newer attempt keeps being checked |
| A **second** attempt also succeeds | Recorded `SUCCESS`/`DUPLICATE`; bill, `paidAt`, method untouched; order flagged `DUPLICATE_PAYMENT` |
| Staff took cash, then PhonePe succeeds | Same: flagged duplicate; the cash record is **not** overwritten |
| Verified payment for a `CANCELLED` order | `paymentStatus=PAID`, status stays `CANCELLED`, history untouched, flagged `LATE_PAYMENT` |
| PhonePe took a different amount (or the bill changed mid-payment) | Attempt `AMOUNT_MISMATCH`; **order not paid, not promoted**; flagged `AMOUNT_MISMATCH` with expected vs received |
| V1 callback while our DB is down | **HTTP 500** → PhonePe redelivers; nothing was acknowledged. Redelivery is idempotent |
| Unknown / foreign merchant id in a callback | 200 (nothing to retry), ignored |
| Callback bad signature / malformed | 400 |
| PhonePe unreachable during a check | Attempt stays `PENDING`, error counted, back-off still advances |

## 5. Background reconciliation (`runPaymentReconTick`, every 60 s)
- Picks every `PENDING` attempt due (`nextCheckAt <= now`) for **any** order — pay-first or not — plus open refunds.
- Each is **claimed** atomically (moves `nextCheckAt`, `checkCount++`) so two servers/ticks never check the same attempt.
- Back-off: first check 30 s after creation, then 30 s × 2ⁿ, capped at 15 min.
- **Limit: 12 checks**, then `EXPIRED`; max 25 attempts + 10 refunds per tick.
- Applies the result through the same atomic path as a callback; screens get the socket event; a paid pay-first order is promoted.

## 6. Admin recovery workflows
Admin → **Invoices** → **Payment review** tab (count badge) → **Review** on a row → **PhonePe payments** panel in the bill drawer.
The tab is fed by `GET /api/admin/payments/review`, **not** by the invoice list, so it shows an order whatever its invoice state or date — including an unpaid, not-yet-served order. It lists two kinds:

| Kind | Meaning |
|---|---|
| **Flagged** (red) | Paid after cancellation · paid more than once · PhonePe took a different amount. Stays listed until the review is marked reviewed (a refunded one stays until then too) |
| **Unconfirmed** (amber) | Order **not paid and not cancelled**, and its PhonePe attempt is still unanswered 15 minutes after it started (or the background check gave up: `EXPIRED`). The customer may have paid and the callback was lost — use **Re-check with PhonePe**. Only attempts from the last 7 days count; cancelled and paid orders are never listed as unconfirmed |

The invoice list still shows the red "Payment review" badge on a flagged bill, but finding work to do no longer depends on it.

| Action | Who | What it does |
|---|---|---|
| **Re-check with PhonePe** | Admin, Manager | Asks PhonePe about every unfinished attempt now; amount and order id are verified; records who checked |
| **Refund** (per payment) | Admin | Full refund of one verified payment, with a written reason. One live refund per payment is enforced by a unique index |
| **Check status** (refund) | Admin, Manager | Reads the refund's real state from PhonePe |
| **Mark reviewed** | Admin | Closes the review with a note and who/when. Blocked while a refund is in flight. Never marks paid, never changes the order |

**Playbooks**
- *Late payment:* Refund it (or refund in the PhonePe dashboard, then Mark reviewed with a note). The order stays cancelled.
- *Duplicate:* Refund the extra payment (the first one cannot be refunded here while the order is live).
- *Amount mismatch:* The order was not paid. Refund what was received, or settle the bill another way (staff payment tools) and Mark reviewed.
- *Refund shows REQUESTED:* PhonePe did not confirm the request (timeout). It **blocks a second refund** on purpose. Click **Check status**; if PhonePe has no such refund after a long time, do it in the PhonePe dashboard and Mark reviewed.
- *Refund FAILED:* the payment is free again; request a new refund.

Refunds made directly in the PhonePe dashboard are picked up through the V2 `pg.refund.*` webhook (V1: not reported automatically — use Mark reviewed with a note).

## 7. API
| Method | Endpoint | Auth |
|---|---|---|
| GET | `/api/admin/payments/review` (full order documents with `reviewKind` FLAGGED / UNCONFIRMED; `?resolved=1` adds reviewed ones) | admin, manager |
| GET | `/api/admin/orders/:id/payment/detail` | admin, manager |
| POST | `/api/admin/orders/:id/payment/recheck` | admin, manager |
| POST | `/api/admin/orders/:id/payment/refund` `{attemptId, reason}` | **admin** |
| POST | `/api/admin/orders/:id/payment/refunds/:refundId/check` | admin, manager |
| POST | `/api/admin/orders/:id/payment/resolve` `{note}` | **admin** |

## 8. Limits (honest list)
- Refunds are **full amount, one per payment**; no partial refunds.
- The V1 refund request (`POST /pg/v1/refund`) and V1 refund-status call follow PhonePe's V1 docs but have **not been run against the sandbox**. V2 refund calls are likewise unverified. Nothing refunds automatically — only an Admin click does.
- A refund left `REQUESTED` after a timeout cannot be told apart from "never reached PhonePe" by the app alone (see playbook).
- The V2 webhook `Authorization` digest encoding is still unconfirmed with PhonePe.
