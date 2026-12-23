# 12 — QA SOP

| Field | Value |
|---|---|
| Document ID | EZL-BOD-12 |
| Version | 0.1 (Draft) |
| Owner | QA lead (covered by the CTO plus an independent reviewer until staffed) |
| Approver | CTO |
| Related | [06 Implementation §10](06-Project-Implementation-Document.md#10-qa-testing) · [11 Developer SOP](11-Developer-SOP.md) |

## 1. Purpose

This SOP defines how eZentix Labs verifies that software meets requirements and does not break existing behaviour before it reaches a client.

## 2. Current state (evidence)

| Item | Evidence | Status |
|---|---|---|
| Backend automated tests | ~76 files in `restaurant-server/test/`, plain Node + assert; cover the state machine, payments, inventory, KOT, billing, coupons, employees and more | Implemented |
| Print-service tests | `npm test` chaining 13 suites, including a real reconnect/dedup test | Implemented |
| Frontend tests | A few unit tests (admin floor state and menu categories; waiter and kitchen i18n). Builds are the main gate | Partially Implemented |
| Test status | On some branches: 3 failing backend tests, 1 failing customer test, admin lint errors and missing translations (`discovery/fact_sheet.md` §7–8) | Partially Implemented |
| CI | None | Not Implemented |
| Coverage measurement | None | Not Implemented |
| AI QA agents | `.claude/agents/qa-tester.md`, `regression-tester.md`, `integration-tester.md`, `security-reviewer.md` (read-only) | Implemented (tooling) |
| Manual test cases, defect log, QA sign-off records | None | Not Implemented |
| Hardware / real-device testing | Not possible in a dev environment (README "cannot be tested"); real printers and phones needed | Partially Implemented |

## 3. Test levels

| Level | What | Who | When |
|---|---|---|---|
| Unit / service | Business logic in services and utils | Developer | Every change |
| Integration | Backend ↔ Socket.IO ↔ apps ↔ print service | Developer + QA | Features crossing components |
| Functional | Feature against acceptance criteria | QA | Every feature on staging |
| Regression | Critical flows (§5) | QA | Every release |
| Hardware | Printers (LAN, USB, USB direct), kitchen display, phones | QA / implementation | Printer or print-service changes; each new site |
| Payment sandbox | Gateway success / failure / pending / duplicate / forged callback | QA | Payment changes |
| Security | Auth, RBAC, PII in sockets, secrets | Security reviewer | Monthly, and for auth/socket/payment changes |
| UAT | Client acceptance | Client, supported by BA/QA | Before go-live |

## 4. Procedure per release

| Step | Activity | Output |
|---|---|---|
| 1 | Review requirements and acceptance criteria; ask questions early | Clarified criteria |
| 2 | Write or update test cases (ID, requirement ID, preconditions, steps, expected result) | Test-case list |
| 3 | Confirm the automated gate is green (Document 11 §6) | Gate summary |
| 4 | Execute functional tests on staging with synthetic data | Results |
| 5 | Execute the regression suite (§5) | Results |
| 6 | Log defects (§6) | Defect log |
| 7 | Verify fixes; re-run affected regression | Updated results |
| 8 | Issue the QA report and release recommendation (§8) | Sign-off |

## 5. Critical regression flows (Zen OS)

| # | Flow | Must verify |
|---|---|---|
| R1 | Customer QR order → staff accept → edit window → kitchen | Status sequence; KOT printed exactly once; stock deducted once |
| R2 | Waiter order → kitchen → ready → served → bill settled | Placed → Cooking → Ready → Eating → Completed on the floor board |
| R3 | Edit after kitchen | Change slip lists only the differences; stock re-counted; READY/DELIVERED reopens to PREPARING |
| R4 | Payments | Cash, UPI (manual verify), split cash/online adds up to total; PhonePe success / failure / pending / duplicate callback / amount mismatch |
| R5 | Pay-first online order | Hidden from waiter/kitchen until paid; cancelled at deadline if unpaid |
| R6 | Coupons | Discount kept through every re-price; audience rules enforced server-side |
| R7 | Printing | Print-service restart and reconnect: no duplicates, no lost jobs |
| R8 | Roles | A chef can only do CONFIRMED→PREPARING and PREPARING→READY; a manager cannot edit admin/manager records; a deactivated user is blocked |
| R9 | Kitchen privacy | Kitchen feed contains no customer phone or payment data |
| R10 | Menu | Schedules, sold-out-today auto-restore, category ordering |
| R11 | Duty | Duty stays ON through phone sleep/network loss; history records written |
| R12 | Languages and themes | English/Bengali switch and light/dark on changed screens |

## 6. Defect management

| Severity | Definition | Release impact |
|---|---|---|
| **Critical** | Data loss or corruption, wrong money or payment status, security/PII exposure, core ordering or kitchen flow blocked | Blocks release |
| **High** | Major feature broken; no reasonable workaround | Blocks release unless the CTO records a risk acceptance |
| **Medium** | Feature partly broken; workaround exists | Fix planned; may ship with a known-issues note |
| **Low** | Cosmetic, minor text | Backlog |

Each defect records: ID, requirement ID, environment, build/commit, steps to reproduce, expected vs actual, severity, evidence (screenshots with synthetic data, logs), reporter, assignee and status (Open → Fixed → Verified → Closed, or Won't fix with reason).

## 7. Test data and environments

- Staging only, with synthetic data (no real customer names or phones).
- Payment testing only with sandbox credentials and the provider's test app.
- No testing against a live client's production deployment, except a post-deployment smoke test by the CTO (Document 15 §4).

## 8. QA sign-off report

| Field | Content |
|---|---|
| Release / build | Tag / SHA |
| Scope | Requirement and change-request IDs |
| Automated gate | Pass/fail summary per suite |
| Functional results | Passed / failed / blocked counts |
| Regression results | R1–R12 status |
| Open defects | By severity, with links |
| Risks and known issues | |
| Recommendation | **Release** / **Release with known issues (CTO acceptance attached)** / **Do not release** |
| Signed | QA, date |

## 9. QA metrics

Reported monthly (Document 16): defects escaped to production, defect density per release, first-pass UAT acceptance rate, automated test pass rate, time to verify fixes.
