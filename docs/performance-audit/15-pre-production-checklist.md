# 15 — Pre-production checklist (Phase 1 + security hardening)

Everything below is **for the owner to run after approval**. Nothing has been deployed, committed,
or created in any database.

## A. Before deploying

- [ ] Review the working-tree diff (25 modified + 6 new source/test files; see 10 §Files and 14 §5).
- [ ] Commit on a branch (not done by the assistant).
- [ ] Backend tests on a clean checkout: `cd restaurant-server && for f in test/*.test.js; do node "$f"; done`.
      Expected: **1,097 passed, 6 failed**, and the 6 must be exactly the known baseline tests
      (`editAfterKitchen` ×1, `menuDescription` ×4, `menuStructure` ×1). Any other failure = stop.
- [ ] `node docs/performance-audit/benchmarks/session-ended.test.mjs` → 19/19.
- [ ] `node docs/performance-audit/benchmarks/security-verify.mjs` → 36 pass / 0 fail.
- [ ] `npm run build` in admin, waiter, kitchen, customer; `npm run lint` in admin.
- [ ] **Step 0 facts** (09 §5): Render region/plan/instances, Atlas region/tier, `rtt-probe.mjs` output.
- [ ] **Index inventory**: `node docs/performance-audit/benchmarks/index-diff.mjs` against production
      (read-only). `missingDeclared` should be empty; anything listed there would be built by Mongoose
      at the next start, independent of this change. Review before deploying.
- [ ] **Staging doesn't exist yet** (17 §0). Create it, then run 17 §2.4 (guarded script) and the
      smoke test there first.

## B. Deployment sequence

| Step | What | Why this order | Compatible with |
|---|---|---|---|
| 1 | **Backend** (`restaurant-server`) to Render | new rules are server-side; new routes are additive | current admin, waiter, kitchen, customer, delivery, print-service builds |
| 2 | Smoke test (C) | | |
| 3 | **Customer app** | adds the `rt` pass-through and the login view | the new backend (old builds keep working for logged-in customers) |
| 4 | **Admin, Waiter, Kitchen apps** (any order) | session-end handling; admin sidebar counts | the new backend. Their old builds still work (the server still disconnects deactivated users; they just don't show the message) |
| 5 | Staff tap **"Reload"** when the PWA offers the update (`registerType: "prompt"`) | | |
| 6 | **Index** `user_1_createdAt_-1` (16 §6). **Only with separate approval**, any time after step 1 | the code is correct without it, just faster with it | |

No database migration, no environment variable change, no PhonePe/Firebase change in any step.

## C. Smoke test after step 1 (normal usage only, no load testing)

| # | Check | Expected |
|---|---|---|
| 1 | `GET /api/health` | `commit` = deployed SHA |
| 2 | Open `https://<backend>/api/orders/<any order id>` in a private window (no login) | **401** `ORDER_LOGIN_REQUIRED`, no order data |
| 3 | Customer places an order while logged in, follows it on the order page | live status, as before |
| 4 | Staff order + KOT + kitchen board | unchanged |
| 5 | Admin sidebar badge | goes up on a new order, down on completion |
| 6 | Online payment end to end (if PhonePe is live): pay, return | "Order Placed Successfully" after PhonePe confirms; the URL now contains `&rt=` |
| 7 | Same return URL opened in a **private window** | only the payment outcome + "Log in to see your order"; no items, name or phone |
| 8 | Deactivate a test waiter in Admin → Employees while that waiter's app is open | waiter app: "Your account has been deactivated…", lands on login, can't get back in |
| 9 | `GET /api/test-whatsapp/9xxxxxxxxx` without a login | 401 |
| 10 | Render logs | no new errors |

Stop criteria: any failed order placement, missing KOT, broken payment return, or a logged-out active
staff member. **Roll back the backend first** (D), then investigate.

## D. Rollback

| What | How | Effect |
|---|---|---|
| Backend | Render → Deploys → **Rollback** to the previous deploy | re-opens H1/H2 and the Phase 1 issues; no data to undo (nothing new is stored, no schema/index change) |
| Customer app | redeploy the previous build | the `rt` parameter is ignored; the logged-in return flow is unchanged |
| Admin / Waiter / Kitchen apps | redeploy the previous builds | deactivated users are still disconnected by the server, just without the message |
| Index (if built) | `db.orders.dropIndex("user_1_createdAt_-1")` (16 §5) | slower "My orders", same results |
| Partial rollback | each fix is a separate hunk (10 §Files, 14 §5). Reverting only the idempotency owner check = revert `assertSameOrderRequester` in `services/orderService.js` | |

Payment tokens already issued (`rt`) simply stop working after a backend rollback, which only
affects the restricted no-login view.

## E. After rollout (first days)

- [ ] Render logs: count of 401 `ORDER_LOGIN_REQUIRED` and 409 `IDEMPOTENCY_KEY_CONFLICT`. A high
      409 rate would mean a client reuses keys across users (unexpected; investigate).
- [ ] Customer feedback on the order page after PhonePe (the restricted view should be rare).
- [ ] Atlas Performance Advisor: the duplicate-order COLLSCAN and the dashboard `$group` should be
      gone from the slow queries (Phase 1).
