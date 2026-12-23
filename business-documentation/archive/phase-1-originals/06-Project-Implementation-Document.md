# 06 — Project Implementation Document

| Field | Value |
|---|---|
| Document ID | EZL-BOD-06 |
| Version | 0.1 (Draft) |
| Owner | CTO (technical) · Project Manager (delivery) |
| Approver | CEO / Managing Partner |
| Templates | [PROJECT-TRACKER-TEMPLATE](templates/PROJECT-TRACKER-TEMPLATE.md) · [MEETING-MINUTES-TEMPLATE](templates/MEETING-MINUTES-TEMPLATE.md) · [HANDOVER-CHECKLIST](templates/HANDOVER-CHECKLIST.md) |
| Related | [11 Developer SOP](11-Developer-SOP.md) · [12 QA SOP](12-QA-SOP.md) · [15 Security & Deployment](15-Security-and-Deployment-Policy.md) |

## 1. Purpose

This document defines how eZentix Labs runs a project from initiation to closure. The technical steps match the architecture actually in the repository (one Node/Express/Socket.IO backend, one MongoDB per deployment, React/Vite web apps, a React Native rider app, and an on-premises Windows print bridge) and the engineering rules in `CLAUDE.md`.

## 2. Lifecycle overview

| Phase | Gate (must be true to exit) | Gate owner |
|---|---|---|
| 1. Initiation | Signed agreement, advance received, PM assigned | CEO / MP |
| 2. Planning | Approved plan, tracker live, risks logged, environments ready | PM + CTO |
| 3. UI/UX design | Designs approved by client (where in scope) | PM |
| 4. Development | Features complete on branch, reviewed, tests added | CTO |
| 5. QA testing | QA sign-off, no open Critical/High defects | QA |
| 6. Demo & UAT | Client UAT sign-off | PM |
| 7. Deployment | Production release checklist complete | CTO |
| 8. Monitoring / hypercare | Hypercare window ends with no open P1/P2 | CTO + Support |
| 9. Closure | Handover signed, final invoice paid, closure report filed | PM + CEO / MP |

## 3. Project initiation

| Activity | Output |
|---|---|
| Confirm signed agreement, CRD v1.0 and advance (Document 08) | Initiation checklist |
| Assign PM, technical lead and team | Project roster |
| Create project ID `PRJ-<YYYY>-<NNN>` and a project folder | Folder with CRD, quote, agreement |
| Kickoff meeting with the client (agenda: scope, plan, roles, communication, dependencies, UAT approach) | Minutes from the template |
| Collect client inputs (CRD Appendix A for Zen OS) and third-party account owners | Input tracker |

## 4. Planning

- **Work breakdown:** one tracker row per requirement ID (from the CRD), split into tasks of no more than 2 days.
- **Schedule:** milestones aligned to payment milestones (Document 05 §8).
- **Environments** (see §8): confirm a staging deployment exists for the project. Today **no staging environment is evident** (`docs/developer-collaboration-audit/DEVELOPMENT_ENVIRONMENT_STRATEGY.md`). Creating one is a planning task until it becomes standard.
- **Risk register:** created at planning and reviewed weekly (§12).
- **Communication plan:** per Document 07.

## 5. UI/UX design

| Step | Rule |
|---|---|
| Wireframes / prototype | Client approves before build for any new screen |
| Design system | Reuse existing shared components and theming. The frontends deliberately use hand-rolled components with no UI kit or CSS framework (CLAUDE.md conventions) |
| Languages | Every new user-facing string goes through i18n. Admin has an `i18n:check` script; waiter and kitchen have i18n tests |
| Themes | Light and dark |
| Accessibility | Readable contrast in both themes; touch targets usable on restaurant phones and tablets |
| Branding | Per-client branding through each app's `brand.js` and `/brand/*` assets; the database profile name/logo wins once loaded |

## 6. Development

Detailed rules: [11 — Developer SOP](11-Developer-SOP.md) and `CLAUDE.md`. Key implementation principles for this codebase:

1. **One backend, one database per deployment.** Never add a second backend, a second database or tenant resolution from request headers.
2. **The server is authoritative** for price, order status, order source, payment status, role and stock.
3. **Import canonical enums.** Never hardcode status, type or payment strings.
4. **Services layer, thin controllers.** RBAC is wired in routes.
5. **Idempotency** through atomic conditional updates and unique indexes, never check-then-write.
6. **Read the protected files fully before changing them:** `orderStateMachine.js`, `orderService.js`, `sockets/socket.js`, `inventoryService.js`, `print-service/src/queue.js`.

## 7. Git workflow

### 7.1 Current state (evidence)

| Item | Observed |
|---|---|
| Branches | `main`, `dev`, `feature/*`, `features/offline-edition`, `from-android-print` |
| Flow | feature → `dev` → `main` (inferred) |
| Pull requests / review records | None in repository |
| Branch protection | Not evident; repository on a personal account |
| Tags / releases | None |
| Commit messages | Often terse ("fixed", "test", "demo") |

### 7.2 Required workflow

| Branch | Purpose | Who merges | Protection |
|---|---|---|---|
| `main` | Production. Every commit is deployable and deployed | CTO, via PR only | Protected; review required; CI required |
| `dev` | Integration / staging | Reviewer, via PR | CI required |
| `feature/<ticket>-<short-name>` | One feature or fix | Author opens the PR | — |
| `hotfix/<ticket>-<short-name>` | Urgent production fix, branched from `main` | CTO | Merge back into `dev` immediately after |

- **Commit messages:** `<type>(<area>): <summary>`, for example `fix(orders): keep coupon on re-price`. Reference the ticket or requirement ID.
- **Releases:** tag `main` on every production deployment (`vYYYY.MM.DD-n`) and record the deployed commit SHA. Today the deployed SHA is unknown (`docs/system-design/00` §14).
- **Client-specific work:** keep it on the same codebase with per-client configuration and branding, not long-lived client forks.

## 8. Environments

| Environment | Purpose | Data | Status |
|---|---|---|---|
| Local | Developer machine | Synthetic | Implemented |
| Staging | Integration, QA, client demo, UAT | **Synthetic only**; separate database, Firebase project, JWT secret and PhonePe UAT keys | **Not Implemented**. Recommended in `DEVELOPMENT_ENVIRONMENT_STRATEGY.md` |
| Production (cloud) | Live client | Real | Implemented (Render / Vercel / Atlas, inferred) |
| On-premises | Print service; Offline Edition (partial) | Real | Implemented (print) / Partial (offline) |

## 9. Code review

| Rule | Detail |
|---|---|
| Every change goes through a PR | Including the CTO's own changes. While there is only one developer, use the AI code-review agent (`.claude/agents/code-reviewer.md`) plus a self-review checklist, and record the review in the PR |
| Reviewer checklist | Correctness; CLAUDE.md compliance (enums, server authority, idempotency, socket room rules); tests added; no secrets or client data; dependency and licence check; i18n; migration needed? |
| Critical areas need CTO review | State machine, pricing, payment, inventory deduction, sockets, auth/RBAC, print queue |
| Turnaround | Reviews within 1 business day |

## 10. QA testing

Full procedure: [12 — QA SOP](12-QA-SOP.md). Minimum quality gate for any release:

| Check | Command (from CLAUDE.md) | Required result |
|---|---|---|
| Backend tests | `cd restaurant-server && for f in test/*.test.js; do node "$f"; done` | All pass |
| Print-service tests | `cd print-service && npm test` | Pass (if changed) |
| Frontend builds | `cd <app> && npm run build` for admin, customer, waiter, kitchen | All succeed |
| Admin lint | `cd admin && npm run lint` | No errors |
| Admin translations | `cd admin && npm run i18n:check` | No missing strings |
| Functional / regression | QA test cases on staging | Signed off |

**Current state:** on some branches there are failing backend tests (dining-radius fixtures, menu structure) and admin lint errors (`discovery/fact_sheet.md` §7–8). These must be fixed before the gate can be enforced in CI.

## 11. Deployment, demo and monitoring

### 11.1 Customer demonstration and UAT

1. Deploy the release candidate to staging.
2. Run the demo with the client against CRD acceptance criteria.
3. The client executes UAT test cases. For payment, use the provider's sandbox and test app (as in `docs/phonepe-integration/CLIENT_ACTION_CHECKLIST.md` UAT cases).
4. Record defects. Fix and re-test them.
5. Get written UAT sign-off.

### 11.2 Production deployment

Follow [15 — Security & Deployment Policy §4](15-Security-and-Deployment-Policy.md#4-production-deployment-policy). Components and their deployment method:

| Component | Deployment | Notes |
|---|---|---|
| `restaurant-server` | Render web service (inferred), from `main` | Run migrations/scripts as dry runs first (e.g. `migrate-khoai.js` pattern) |
| `admin`, `customer`, `waiter` | Vercel (inferred) | Bump the PWA cache version so clients update |
| `kitchen` | Hosting UNKNOWN **[MCR]** | |
| `print-service` | `SohojPrintService.exe` release installed on the client PC | Never ship a release package containing `.env`, keys or `data/` |
| `delivery-app` | Signed APK/AAB built by the company with the company keystore | Keystore never in git |
| Database changes | Scripted, idempotent, dry-run first, backup before applying | |

### 11.3 Monitoring and hypercare

| Item | Requirement | Status |
|---|---|---|
| Health check | `/api/health` polled by an uptime monitor | Endpoint exists; monitor **Not Implemented** |
| Error tracking | Central error logging/alerts | Not Implemented |
| Print queue | Watch for skipped jobs (jobs auto-skip after 30 minutes) | Not Implemented as an alert |
| Backups | Verified daily backups and a tested restore | Not Verifiable |
| Hypercare | **[MCR]** days of heightened support after go-live; daily check-in with the client | Recommended |

## 12. Risk management

| Step | Practice |
|---|---|
| Identify | At planning and every weekly review |
| Assess | Likelihood (1–5) × Impact (1–5): ≥15 Critical, 10–14 High, 5–9 Medium, ≤4 Low (scale already used in `RISK_REGISTER.md`) |
| Respond | Avoid / reduce / transfer / accept, with an owner and a date |
| Monitor | Weekly; Critical risks reported to management immediately |

**Standing risks for Zen OS projects:**

| Risk | Typical response |
|---|---|
| Client internet outage during service | Disclose; recommend a backup 4G router; paper KOT fallback procedure |
| Print PC off or printer offline | Train staff; skipped-job awareness; spare-printer advice |
| Payment KYC delays at the provider | Start KYC at kickoff; go live with cash/UPI first |
| Key-person dependency | Documentation, second developer, shared credentials vault |
| Scope creep in change rounds | Change control (§13) |
| Data/credential leakage | Document 15 controls |

## 13. Change management

```mermaid
flowchart LR
    A["Change requested by client or team"] --> B["PM logs CR with ID"]
    B --> C["CTO assesses impact: effort, risk, schedule"]
    C --> D["Price per Document 05 section 10"]
    D --> E{"Client approves in writing?"}
    E -- "No" --> F["CR closed as rejected"]
    E -- "Yes" --> G["CRD revised and plan updated"]
    G --> H["Implement, test, release"]
```

**Change request record fields:** CR ID · date · requested by · description · requirement IDs affected · reason · effort · price · schedule impact · risk · approval (client + eZentix) · status.

**Open decisions** are logged with an owner and a due date. Client A's four open owner decisions (ORD-01, EMP-02, INV-02, AUD-01) had no owner or date, which is a pattern to avoid.

## 14. Project tracker

Use [templates/PROJECT-TRACKER-TEMPLATE.md](templates/PROJECT-TRACKER-TEMPLATE.md) (or the same columns in the company's tracking tool **[MCR]**). It holds: project summary, milestones, task list by requirement ID, defects, risks, change requests, decisions and status history.

## 15. Project closure

| Step | Owner | Output |
|---|---|---|
| All deliverables accepted | PM | Signed acceptance |
| Handover completed | PM + CTO | [HANDOVER-CHECKLIST](templates/HANDOVER-CHECKLIST.md) signed |
| Final invoice paid | Finance | Receipt |
| Access cleanup: temporary accounts, contractor access, test keys | CTO | Access register updated |
| Lessons-learned review | PM | Closure report: what went well, what to change, estimate vs actual |
| Transition to support | Support lead | Client added to the support register with SLA tier |
| Archive project folder | PM | Records retained per policy **[MCR]** |
