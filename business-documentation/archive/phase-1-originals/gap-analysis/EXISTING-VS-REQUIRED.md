# Gap Analysis — Existing vs Required

| Field | Value |
|---|---|
| Document ID | EZL-BOD-GAP |
| Version | 0.1 (Draft) |
| Owner | CEO / Managing Partner, with CTO |
| Basis | Repository inspection (branch `from-android-print`, 2026-12-16), existing audits in `docs/` and `discovery/`, and the requirements in Documents 01–16 |
| Roadmap | [IMPROVEMENT-ROADMAP.md](IMPROVEMENT-ROADMAP.md) |

## 1. How to read this table

**Classification:** Implemented · Partially Implemented · Not Implemented · Not Verifiable · Management Confirmation Required (MCR).
**Priority:** **P1** = do within 30 days (legal, security or revenue exposure) · **P2** = within 90 days · **P3** = within 6–12 months.

> **Software capability ≠ company practice.** A "Partially Implemented" status for an engineering process means the repository shows the practice in some form. It does not prove the company follows it consistently. Business processes that would live outside the repository (sales, finance, HR) are "Not Verifiable" rather than "Not Implemented": they may exist, but nothing here shows them.

## 2. Gap table

### 2.1 Governance and company

| ID | Area | Existing Implementation | Business Requirement | Gap | Classification | Priority | Recommendation |
|---|---|---|---|---|---|---|---|
| G-01 | Legal entity & branding | Customer app: "Powered by eZentix Labs" → ezentix.com. Admin Help page: company "CharubalaInc LLP". Product called "Zen OS" in docs and "Sohoj" in package and executable names | One contracting entity and IP owner; consistent client-facing naming (Docs 00, 08, 13) | Two LLP names in client-facing apps; brand architecture undefined | MCR | **P1** | Partners decide the contracting/IP-owning entity and brand names; then align the Help page, footer, invoices and website |
| G-02 | Policy framework | Engineering rules (`CLAUDE.md`); audits; no company policies | Approved policies (this pack) | No approved company policies | Not Implemented | **P1** | Review and approve this pack; resolve MCR items |
| G-03 | Reference structure | Reference PDF named in the brief not found | Align the pack with the reference PDF | Structure unverified against the reference | MCR | P3 | Provide the PDF; compare against Docs 01–08 |
| G-04 | Company-owned accounts | Repository on a personal GitHub account; hosting/DB/Firebase/PhonePe account ownership unknown | Business-critical accounts owned by the LLP (Docs 03, 15) | Ownership unclear or personal | Partially Implemented / Not Verifiable | **P1** | Create a GitHub org; inventory every account and move it to company ownership with a break-glass holder |
| G-05 | Key-person dependency | ≈98% of commits from one account | Bus factor ≥2 (Docs 02, 09) | Single point of failure for code, deployments and client knowledge | Implemented (as a risk) | **P1** | Shared credential vault; Partner break-glass; documentation (done in part); second developer (P2) |

### 2.2 Sales, marketing and commercial

| ID | Area | Existing Implementation | Business Requirement | Gap | Classification | Priority | Recommendation |
|---|---|---|---|---|---|---|---|
| S-01 | Pricing | Draft tiers and fees marked "suggested placeholders" (outside repo) | Approved price list, rate card and discount matrix (Doc 05) | No approved prices | MCR | **P1** | Approve the price list and discount limits |
| S-02 | Tier enforcement in product | No entitlement or feature-flag layer (draft mapping, "launch blocker") | Tiers enforceable server-side if sold | Tiered pricing can't be enforced | Not Implemented | P2 | Decide whether to sell tiers; if yes, build server-side entitlements |
| S-03 | Lead & pipeline management | None in repo | CRM, lead register, pipeline stages (Doc 13) | No pipeline visibility | Not Verifiable | P2 | Adopt a CRM (even a structured sheet) with the stages in Doc 13 §3.3 |
| S-04 | Quotation process | None | Numbered quotes from a template with approvals (Doc 05) | Ad hoc | Not Verifiable | **P1** | Use the quotation template and quote register |
| S-05 | Marketing claims control | Draft mapping lists Shipped / Partial / Roadmap per feature | Only Shipped features marketed (Docs 03, 13) | Website content not reviewed against product status | Not Verifiable | P2 | CTO reviews ezentix.com claims against `docs/system-design/25-…` |
| S-06 | Demo environment | None evidenced | Demo deployment with synthetic data (Doc 13 §3.4) | Risk of demoing on live client data | Not Implemented | P2 | Build together with staging (O-02) |
| S-07 | Multi-outlet offer | Single-tenant design; one outlet per deployment | Clear sales positioning (Doc 04 §6) | Risk of over-selling to chains | Implemented (product limit) | P2 | Keep disclosure in sales material; roadmap decision on consolidated reporting |

### 2.3 Delivery and requirements

| ID | Area | Existing Implementation | Business Requirement | Gap | Classification | Priority | Recommendation |
|---|---|---|---|---|---|---|---|
| D-01 | Requirements | Client A tracker with IDs; product discovery questionnaire | Signed CRD with acceptance criteria and NFRs (Doc 04) | No signed scope, acceptance criteria or NFR targets | Partially Implemented | **P1** | Use the CRD template for every engagement; retro-baseline Client A's current scope |
| D-02 | Change control | Change round implemented with IDs and a final report | CR log with impact and written approval before work (Doc 06 §13) | No evidence of pricing or approval per change | Partially Implemented | P2 | Use the CR fields in the project tracker |
| D-03 | Open decisions | Client A: four owner decisions without owner or date | Decision log with owner and due date | Decisions drift | Partially Implemented | **P1** | Assign owners and dates to ORD-01, EMP-02, INV-02, AUD-01 |
| D-04 | Project tracking | None in repo | Tracker per project (Doc 06 §14) | No visible plan, effort or RAG | Not Verifiable | P2 | Adopt the project tracker template or tool |
| D-05 | UAT & acceptance | PhonePe UAT test list (client-side) | Signed UAT per release (Docs 06, 08) | No acceptance records | Partially Implemented | P2 | UAT sign-off form within the CRD/handover |
| D-06 | Handover | None | Handover checklist per project (Doc 08) | No handover records | Not Implemented | P2 | Run the handover checklist for Client A retrospectively |
| D-07 | Release notes | Client A completion report (good model) | Release notes each release (template T7) | Only one instance | Partially Implemented | P2 | Standardise per release |

### 2.4 Engineering, quality and operations

| ID | Area | Existing Implementation | Business Requirement | Gap | Classification | Priority | Recommendation |
|---|---|---|---|---|---|---|---|
| Q-01 | Engineering standards | `CLAUDE.md`; system-design docs; services architecture | Documented standards (Doc 11) | — | Implemented | — | Keep `CLAUDE.md` authoritative and current (some docs drift noted in `docs/system-design/22` §2) |
| Q-02 | Automated tests health | ~76 backend test files; print-service suite; some failures on branches (dining radius fixtures, menu structure, customer add-on); admin lint and i18n errors | Green quality gate (Docs 06, 12) | Gate not green, so it can't be enforced | Partially Implemented | **P1** | Fix failing tests and lint errors before adding CI |
| Q-03 | CI | None | CI on every PR (Doc 15 §4.3) | No automated gate | Not Implemented | **P1** | Add CI running the commands in `CLAUDE.md` |
| Q-04 | Code review | AI review agents defined; no PR history | PR + review for every change (Docs 06, 11) | No review record; direct commits | Partially Implemented | P2 | PR-only `main`/`dev` once on the org account |
| Q-05 | Git workflow & releases | Feature branches → dev → main; no tags; terse commit messages; deployed SHA unknown | Tagged releases with a release log (Doc 15 §4.10) | No traceability from production to code | Partially Implemented | **P1** | Tag every deployment; record the SHA; commit-message convention |
| Q-06 | QA process | Automated tests and AI QA agents; no manual test cases or sign-off | QA SOP with regression suite R1–R12 and sign-off (Doc 12) | No independent QA records | Partially Implemented | P2 | Write regression test cases; QA report per release |
| Q-07 | Frontend tests | A few unit tests; builds are the gate | Adequate coverage of critical UI flows | Minimal | Partially Implemented | P3 | Add tests for checkout, order edit and billing UI |
| O-01 | Deployment process | Inferred Render/Vercel/Atlas; kitchen hosting unknown; no checklist | Controlled deployment with gate, window, smoke test and rollback (Doc 15 §4) | Undocumented and unverifiable | Not Verifiable | **P1** | Adopt Doc 15 §4; record hosting for every component |
| O-02 | Staging environment | None | Separate staging with synthetic data (Docs 06, 15) | UAT, demos and contractors have nowhere safe to work | Not Implemented | **P1** | Build staging per `DEVELOPMENT_ENVIRONMENT_STRATEGY.md` |
| O-03 | Monitoring & alerting | `/api/health` exists; console logs only | Uptime monitor, error alerts (Doc 15 §3.6) | Outages discovered by clients; no SLA basis | Not Implemented | **P1** | External uptime monitor + error alerting |
| O-04 | Backups & restore | Unknown (cloud); manual (offline) | Automated backups and tested restore | Recoverability unproven | Not Verifiable | **P1** | Confirm Atlas backup tier; schedule a restore test |
| O-05 | Print reliability visibility | Jobs auto-skip after 30 min silently | Staff and support alerted (Doc 14 §6) | Lost paper KOTs go unnoticed | Partially Implemented | P2 | Alert on skipped jobs |
| O-06 | Offline capability | Read-only cache; Offline Edition partly built (uncommitted on another branch); scope decision open | Clear, sellable offline position | Scope undecided; must not be sold | Partially Implemented / MCR | P2 | Decide offline scope (P-01 in system-design docs) |

### 2.5 Security and data protection

| ID | Area | Existing Implementation | Business Requirement | Gap | Classification | Priority | Recommendation |
|---|---|---|---|---|---|---|---|
| C-01 | Committed credentials & client data | Printer key and client customer data inside committed archives | No secrets or personal data in git (Doc 15 §2.3) | Live exposure | Implemented (as a defect) | **P1** | Rotate printer keys now; remove archives; decide on history purge; assess as a personal-data incident |
| C-02 | PII to anonymous sockets | Legacy events send full orders to the room all sockets join | Role-scoped data (Doc 08 §7) | Diner PII exposure | Implemented (as a defect) | **P1** | Remove legacy emits |
| C-03 | Unauthenticated test route | WhatsApp test route open | No unauthenticated side-effect routes | Cost/spam abuse | Implemented (as a defect) | **P1** | Remove the route |
| C-04 | Session security | Long-lived JWT, no revocation; inactive staff sockets in cloud mode | Revocable sessions; immediate deactivation | Leavers may retain access | Partially Implemented | P2 | Token versioning; socket Inactive check |
| C-05 | Platform hardening | No helmet, global rate limit or CORS allow-list | Baseline hardening | Increased attack surface | Not Implemented | P2 | Add headers, limits and allow-list |
| C-06 | Dependency vulnerabilities | Critical/high advisories in several apps | Monthly audit and SLA to fix (Doc 15 §2.4) | Unpatched advisories | Partially Implemented | P2 | Patch Critical/High; monthly audit |
| C-07 | Licensing / IP notice | Backend declares `ISC`; no LICENSE files | Proprietary notice (Doc 08 §6) | Ambiguous licence signal | Not Implemented | P2 | `UNLICENSED` + proprietary LICENSE ⚖ |
| C-08 | Security reviews | Two audits; AI security-reviewer agent | Periodic audit + review of sensitive changes | Findings remain open | Partially Implemented | P2 | Track findings to closure monthly |
| C-09 | Data-protection terms | Draft blueprint (fiduciary/processor) | DPA, privacy notices, retention schedule (Doc 08 §7) | Nothing in force | Not Implemented | **P1** | Legal counsel drafts a DPA and privacy policy ⚖ |
| C-10 | Data export / deletion on exit | No self-serve export confirmed | Export and deletion schedule (Doc 08) | Promise can't yet be honoured | Not Verifiable | P2 | Define a manual export procedure now; build a tool later |

### 2.6 Clients, support and contracts

| ID | Area | Existing Implementation | Business Requirement | Gap | Classification | Priority | Recommendation |
|---|---|---|---|---|---|---|---|
| U-01 | Client agreements | None in repo; draft clause blueprints | Signed agreement + SLA + DPA per client (Doc 08) | Client relationship possibly uncontracted | Not Verifiable / MCR | **P1** | Confirm Client A's contract status; put agreements in place ⚖ |
| U-02 | Support ticketing | In-app form creates tickets **inside each client's DB**; no vendor-side console, priority, assignee or SLA times | Central ticketing with priorities and SLA tracking (Doc 14) | Support team can't see or measure tickets | Partially Implemented | **P1** | Adopt a central help-desk/shared inbox now; later route the in-app form to it |
| U-03 | Support SLAs & hours | Draft targets only | Approved tiers, hours, after-hours P1 cover (Doc 14 §4) | No commitments defined | MCR | **P1** | Approve support tiers |
| U-04 | Incident management | None | Incident procedure and reports (Doc 07 §7) | No post-incident learning | Not Implemented | P2 | Adopt the procedure; first use: the C-01 exposure |
| U-05 | Client communication | Help page channels; client checklists | Status reports, release notes, maintenance notices (Docs 07, 13) | Not standardised | Partially Implemented | P2 | Use templates T1–T12 |
| U-06 | Client register / renewals | None | Contract and renewal register | Renewals may be missed | Not Verifiable | P2 | Create a register (Doc 13 §6) |

### 2.7 People and finance

| ID | Area | Existing Implementation | Business Requirement | Gap | Classification | Priority | Recommendation |
|---|---|---|---|---|---|---|---|
| P-01 | Team structure | One evident technical owner; three contractor roles planned | Defined roles and position register (Docs 02, 09) | Roles undocumented | MCR | **P1** | Complete the position register |
| P-02 | Onboarding/offboarding | Contractor checklist designed | Employee + contractor SOP with access register (Doc 10) | No records of execution | Partially Implemented | P2 | Start the access register now |
| P-03 | Contractor IP | Plan requires a written IP assignment before work | Signed assignment for every external contributor | No evidence of signed assignments | Not Verifiable | **P1** (before any contractor starts) | Legal pack (NDA + services agreement) ⚖ |
| P-04 | Performance management | None | Framework in Doc 16 | No reviews | Not Verifiable | P3 | Start when the team has ≥2 employees |
| F-01 | Invoicing & collections | None in repo | GST invoices tied to contracts and milestones; dunning (Doc 05) | Unknown | Not Verifiable | P2 | Confirm the accounting tool; adopt the quote → invoice flow |
| F-02 | Cost tracking per client | None | Infrastructure and pass-through cost per client (Doc 05 §5) | Margin unknown | Not Verifiable | P2 | Tag vendor costs by client/deployment |
| F-03 | KPI dashboard | None | Monthly dashboard (Doc 16 §7) | No business visibility | Not Implemented | P2 | Start with the KPIs that have data; add more as tools arrive |

## 3. Summary by classification

Counted by each item's **first** classification (55 items in total):

| Classification | Count | IDs |
|---|---|---|
| Implemented (strength) | 1 | Q-01 |
| Implemented (existing defect, risk or product limit needing action) | 5 | G-05, S-07, C-01, C-02, C-03 |
| Partially Implemented | 19 | G-04, D-01, D-02, D-03, D-05, D-07, Q-02, Q-04, Q-05, Q-06, Q-07, O-05, O-06, C-04, C-06, C-08, U-02, U-05, P-02 |
| Not Implemented | 12 | G-02, S-02, S-06, D-06, Q-03, O-02, O-03, C-05, C-07, C-09, U-04, F-03 |
| Not Verifiable | 13 | S-03, S-04, S-05, D-04, O-01, O-04, C-10, U-01, U-06, P-03, P-04, F-01, F-02 |
| Management Confirmation Required | 5 | G-01, G-03, S-01, U-03, P-01 |

Items O-06 and U-01 also need management confirmation alongside their first classification.

**By priority:** P1 = 24 items, P2 = 27, P3 = 3, none = 1 (Q-01).

**Strengths to preserve:** the engineering rulebook and architecture (server-authoritative rules, idempotent jobs, verified-only payments, PII-stripped kitchen feed), thorough technical and security audits, the requirement-ID discipline from the Client A change round, and the contractor-isolation plan.

## 4. Management decisions required

| # | Decision | Needed for | Ref |
|---|---|---|---|
| M-01 | Which legal entity (eZentix Labs LLP / CharubalaInc LLP) contracts with clients and owns the IP; official product brand | Agreements, invoices, app branding | G-01 |
| M-02 | Registered company details (LLPIN, GSTIN, PAN, address, Designated Partners) | Templates, invoices | Doc 00 §2 |
| M-03 | Current team: positions, people, employment type | Docs 02, 09, 10 | P-01 |
| M-04 | Service catalogue beyond Zen OS | Docs 00, 05, 13 | Doc 00 C-3 |
| M-05 | Price list, rate card, margin floor, discount limits, payment-milestone percentages | Doc 05 | S-01 |
| M-06 | Whether to sell tiers (and thus build entitlements) | Pricing, roadmap | S-02 |
| M-07 | Hardware resale: yes or no; certified hardware list | Docs 04, 05 | — |
| M-08 | Support tiers: hours, after-hours P1 cover, response/resolution targets | Doc 14 | U-03 |
| M-09 | Business hours; reporting times; meeting days | Doc 07 | — |
| M-10 | Tools: CRM, tracker, help-desk, chat, accounting, password manager, document repository, approved AI tools | Docs 07, 11, 13, 14, 15 | — |
| M-11 | Client A contract status and the four open product decisions (ORD-01, EMP-02, INV-02, AUD-01) | Delivery | U-01, D-03 |
| M-12 | Offline Edition scope and whether it can be sold | Sales, roadmap | O-06 |
| M-13 | IP default position for custom projects (assign vs licence) | Doc 08 §6 | — |
| M-14 | Records-retention periods | Docs 04, 07, 10 | — |
| M-15 | Whether to purge git history of the committed credential archives | Security | C-01 |
| M-16 | Whether to engage the three planned contractors, and when | Docs 10, 15 | P-03 |
| M-17 | Approval of this pack and appointment of each document owner | All | G-02 |
