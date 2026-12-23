# 11 — Developer SOP

| Field | Value |
|---|---|
| Document ID | EZL-BOD-11 |
| Version | 0.1 (Draft) |
| Owner | CTO |
| Approver | CTO (technical), CEO / MP (adoption) |
| Applies to | All developers, including contractors (contractors work in their own repositories; see Document 10 §5) |
| Technical rulebook | **`CLAUDE.md` at the repository root is authoritative for engineering rules. If this SOP and `CLAUDE.md` disagree, `CLAUDE.md` wins and this SOP is corrected** |

## 1. Purpose

This SOP sets out the day-to-day working procedure for developers at eZentix Labs: from picking up a task to getting it into production safely.

## 2. Workstation setup

| Item | Requirement |
|---|---|
| Node.js | v22 (used locally per the discovery fact sheet). Note: no `engines` field is pinned yet |
| Git | Configured with company email; commit signing recommended |
| Repositories | Cloned from the company GitHub organisation (target; today a personal account) |
| Environment files | Copy each app's `.env.example` to `.env`; fill in **staging** values from the password manager. Never production values on a laptop unless the CTO approves |
| Security | Full-disk encryption, screen lock, 2FA on GitHub |

## 3. Codebase orientation (read before your first change)

| Read | Why |
|---|---|
| `CLAUDE.md` | Non-negotiable architecture rules: single backend and database, server authority, enums, socket rooms, payment, printing, inventory |
| `docs/system-design/00-executive-summary.md` to `12-…` | Architecture, data model, API, realtime, order and payment lifecycle |
| The five protected files: `utils/orderStateMachine.js`, `services/orderService.js`, `sockets/socket.js`, `services/inventoryService.js`, `print-service/src/queue.js` | Each has caused a real bug when changed without reading it fully |

## 4. Task workflow

| Step | What you do |
|---|---|
| 1. Pick up | Take a task from the tracker that has a requirement ID and acceptance criteria. If it lacks them, ask the PM/BA |
| 2. Branch | `git checkout dev && git pull`, then `git checkout -b feature/<ticket>-<short-name>` |
| 3. Design check | For changes to orders, pricing, payments, stock, auth or sockets, agree the approach with the CTO first |
| 4. Implement | Follow §5 coding standards |
| 5. Test | Add or extend tests; run the local quality gate (§6) |
| 6. Commit | `<type>(<area>): <summary> [<ticket>]`, with types `feat`, `fix`, `refactor`, `test`, `docs`, `chore` |
| 7. Pull request | PR into `dev` using the PR checklist (§7) |
| 8. Review | Address comments; the reviewer approves |
| 9. Merge | Squash or merge per CTO preference; delete the branch |
| 10. Verify | Confirm on staging; update the tracker and docs |

## 5. Coding standards (summary of `CLAUDE.md`)

1. **One backend, one database.** No tenant resolution from headers; no second backend or auth system.
2. **Server-authoritative fields:** price, order status, order source, payment status, employee role, stock. Re-derive them server-side; never copy from `req.body`.
3. **Never hardcode status/type/payment strings.** Import canonical enums from `restaurant-server/utils/orderStateMachine.js` and related utils.
4. **Order transitions** only through `TRANSITION_ROLES`; every `→ PREPARING` goes through `sendToKitchenTx`.
5. **Idempotency:** atomic conditional `findOneAndUpdate` plus unique indexes; no check-then-save for jobs and payments.
6. **Payments:** only a checksum-verified gateway success may mark an order `PAID`, applied atomically.
7. **Sockets:** chefs never join the `staff` room; kitchen payloads are PII-stripped.
8. **Services layer, thin controllers;** RBAC in routes via `middleware/rbac.js`.
9. **Frontends:** no state-management library, UI kit or CSS framework; hand-rolled components; all strings through i18n.
10. **Restaurant configuration lives in the database** (`RestaurantProfile`), not in environment variables.
11. **Comments** explain *why*, especially around invariants.

## 6. Local quality gate (run before every PR)

```bash
# Backend (plain Node + assert, no jest)
cd restaurant-server && for f in test/*.test.js; do node "$f"; done

# Print service (if touched)
cd print-service && npm test

# Each frontend you touched
cd admin && npm run build && npm run lint && npm run i18n:check
cd customer && npm run build
cd waiter && npm run build
cd kitchen && npm run build
```

A PR with a red gate is not reviewed. Known pre-existing failures must be listed in the PR rather than hidden, and fixing them takes priority (gap analysis Q-02).

## 7. Pull-request checklist

- [ ] Linked ticket / requirement ID; description of what changed and why
- [ ] Tests added or updated; local quality gate green (paste the summary)
- [ ] No hardcoded enum strings; server-authoritative fields respected
- [ ] No secrets, `.env`, keys, keystores, archives, `.exe` files or client data added
- [ ] New dependencies justified; licence acceptable; `npm audit` checked
- [ ] i18n strings added (English + Bengali where the app supports it)
- [ ] Database changes: idempotent migration script with dry-run mode; backup step noted
- [ ] Docs updated (`CLAUDE.md` if a rule changed; README; client release notes)
- [ ] Screenshots for UI changes (synthetic data only)

## 8. Secrets and data handling

- Secrets only in `.env` (git-ignored) and the password manager.
- Never commit release packages (`.zip`, `.exe`) that contain `.env` or `data/` folders. This has already happened and created live risk (risk R-01).
- Test fixtures use synthetic names and phone numbers.
- Never paste code, logs with personal data, or credentials into unapproved AI tools or public sites. Approved AI tools: **[MCR]**.

## 9. AI-assisted development

The repository already uses AI agents (`.claude/agents/`: code-reviewer, qa-tester, regression-tester, security-reviewer, integration-tester, bug-fixer).

| Rule | Detail |
|---|---|
| Human accountability | The developer who merges owns the change, whatever tool produced it |
| Review | AI review supplements human review; it does not replace CTO review of critical areas |
| Data | Only company-approved AI tools with acceptable data terms may see company code **[MCR approved list]** |
| Verification | AI-produced claims ("tests pass", "fixed") are verified by running the gate |

## 10. Hotfixes

1. Branch `hotfix/<ticket>` from `main`.
2. Minimal fix plus a test reproducing the bug.
3. CTO review (may be after deployment in a P1, with a retrospective review within 2 business days).
4. Deploy per Document 15 §4; tag the release.
5. Merge back into `dev` the same day.

## 11. Definition of Done

A task is done when: acceptance criteria are met; tests pass; the PR is reviewed and merged; it is deployed to staging and verified; docs are updated; and the tracker is updated.
