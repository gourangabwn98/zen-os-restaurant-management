# 02 — Validated Gap Register

| Field | Value |
|---|---|
| Document ID | EZL-P2-02 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Reviewer | Technical Lead |
| Approver | Managing Partner **[MCR]** |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | Monthly, at the management review |
| Classification | Confidential |
| Status | Draft |
| Supersedes (for statistics) | Phase 1 `gap-analysis/EXISTING-VS-REQUIRED.md` §3 (Phase 1 file unchanged) |

## 1. Validation of the Phase 1 statistics

Phase 1 reported **55 gaps**: Implemented 1 · Defects/Risks 5 · Partially Implemented 19 · Not Implemented 12 · Not Verifiable 13 · Management Decisions 5, with priorities **P1 24 · P2 27 · P3 3**.

### 1.1 Were the categories mutually exclusive?

**No.** The Phase 1 "classification" mixed four different dimensions in one column:

| Dimension mixed in | Phase 1 values |
|---|---|
| Implementation status | Implemented, Partially Implemented, Not Implemented |
| Evidence status | Not Verifiable |
| Item type | "Implemented (as a defect/risk)", "product limit" |
| Decision status | Management Confirmation Required |

Three records carried two values (G-04 "Partially Implemented / Not Verifiable", O-06 "Partially Implemented / MCR", U-01 "Not Verifiable / MCR"). Phase 1 counted them by their first value, so the counts added up only through that convention.

**Correction:** this register records each dimension separately. Every record has exactly one **implementation status** (Not Implemented / Partially Implemented / Implemented-but-defective) and exactly one **evidence status** (Verified / Partially verified / [NVE]).

### 1.2 Were management decisions separate from implementation gaps?

**No.** Five Phase 1 records (S-01 pricing, D-03 Client A open decisions, O-06 offline scope, U-03 support tiers, P-01 team roster) can only be closed by a management decision; no work is possible until then. They are moved to the [Management Decision Register](05-management-decision-register.md) and **removed from the gap count**. Gaps that depend on a decision keep a cross-reference to the decision ID.

### 1.3 Was the total accurate?

**No, as a count of gaps.** The 55 included:

| Item | Phase 1 ID | Treatment |
|---|---|---|
| A strength, not a gap | Q-01 | Removed (listed in the review pack as a strength) |
| A product constraint, not a gap (one outlet per deployment) | S-07 | Removed (disclosure is covered by sales policy) |
| Pure management decisions | S-01, D-03, O-06, U-03, P-01 | Moved to decision register |
| Duplicate | S-06 (demo environment) ≡ O-02 (staging) | Merged into VG-34 |

### 1.4 Did priority totals reconcile with records?

**Only partly.** 24 + 27 + 3 = 54, plus one record with no priority (Q-01) = 55, so the arithmetic is right. But one "P1" was non-standard ("P1 before any contractor starts"), and the scale did not match the Priority 0–3 roadmap now required. Every record below has been re-prioritised on the **P0–P3** scale.

### 1.5 Duplicates and overlaps

| Overlap | Resolution |
|---|---|
| S-06 demo environment / O-02 staging | Merged → VG-34 |
| C-01 combined credentials and personal data | Split → VG-02 (credentials) and VG-03 (personal data); verification showed they sit in different archives |
| C-09 privacy/DPA / U-01 agreements | Kept separate: VG-37 is the diner-facing policy pages in the product; VG-39 is client contracts |
| Q-05 release tags / O-01 deployment process | Kept separate: tagging is a repository control; deployment process is an operational procedure |
| G-05 key-person risk / P-01 roster | P-01 → decision MDR-03; G-05 stays as VG-15 |
| C-08 findings tracking / C-01–C-05 | Kept: VG-11 is the *process* of tracking findings to closure |

### 1.6 Reconciliation

| Step | Count |
|---|---|
| Phase 1 records | 55 |
| − strength (Q-01) | 54 |
| − product constraint (S-07) | 53 |
| − moved to decision register (5) | 48 |
| − merged duplicate (S-06) | 47 |
| + split of C-01 into two records | 48 |
| + new gaps found in Phase 2 (public repository, refund process, client offboarding, document control) | **52** |

## 2. Validated statistics

### 2.1 By priority (P0 = immediate risk review · P1 = business foundation · P2 = operational maturity · P3 = growth readiness)

| Priority | Count |
|---|---|
| P0 | 7 |
| P1 | 14 |
| P2 | 24 |
| P3 | 7 |
| **Total** | **52** |

### 2.2 By implementation status (mutually exclusive)

| Status | Count |
|---|---|
| Implemented but defective (an existing implementation creates the risk) | 9 |
| Partially Implemented | 16 |
| Not Implemented | 27 |
| **Total** | **52** |

### 2.3 By evidence status (mutually exclusive)

| Evidence | Count |
|---|---|
| Verified | 24 |
| Partially verified | 12 |
| [NVE] | 16 |
| **Total** | **52** |

### 2.4 By category

| Category | Count |
|---|---|
| Security & Privacy | 11 |
| Governance | 6 |
| Commercial | 4 |
| Delivery | 6 |
| Engineering & Release | 6 |
| Operations | 5 |
| Legal & Contracts | 3 |
| Support & Clients | 4 |
| People | 3 |
| Finance | 4 |
| **Total** | **52** |

**Resolved gaps: 0.** No gap is marked resolved, because no remediation has been evidenced.

## 3. Register

**Status column format:** `Open · <implementation status> · <evidence status>`. **Target phase** refers to [09 — Roadmap](09-phase-2-implementation-roadmap.md) items. Phase 1 IDs are shown in brackets.

### 3.1 P0 — Immediate risk review

| ID | Description | Evidence | Category | Priority | Business impact | Recommended action | Owner role | Target phase | Verification criteria | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| VG-01 (new) | The GitHub repository holding Zen OS source, internal docs and committed archives is publicly visible | `gh repo view` → visibility PUBLIC (2026-12-16) | Security & Privacy | P0 | Anyone can obtain the credentials, customer data, security findings and core IP; amplifies VG-02 to VG-05 | Management decision on visibility (MDR-23); then access review | Managing Partner | RM-0.1 | Visibility shows private (or a documented decision to remain public with sensitive material removed); collaborator list reviewed | Open · Implemented but defective · Verified |
| VG-02 (C-01) | Two different printer-device keys sit in `.env` entries inside two git-tracked archives, which are present on `origin/main` and all remote branches | Archive entry names; boolean key check; commits 28cbf9f (2026-10-05) and d6da6f6 (2026-10-12) | Security & Privacy | P0 | A holder of a key can connect as a printer and receive KOT/bill payloads, or report false print statuses. Whether the keys are still active is [NVE] | Revoke and reissue both keys; verify old keys are rejected; history clean-up decision (MDR-11) | Technical Lead | RM-0.2 | Server rejects both old keys; new keys installed; register updated | Open · Implemented but defective · Partially verified |
| VG-03 (C-01) | `Admin_provider.zip` contains a print queue holding customer name and phone fields (counts only: 4 phone, 5 name fields) | Count-only inspection of `Admin_provider/data/queue.json` inside the archive | Security & Privacy | P0 | Personal data of a client's diners is exposed publicly; possible DPDP Act obligations [LGR] | Personal-data exposure assessment per checklist 04; decide on history clean-up (MDR-11) | Managing Partner (with counsel) | RM-0.3 | Documented assessment with legal conclusion; decision recorded | Open · Implemented but defective · Verified |
| VG-04 (C-02) | Anonymous sockets (no token, role `guest`) join the tenant room, and three legacy emits send the full order object there | `restaurant-server/sockets/socket.js` ~L128–140 (guest path), L159 (join), L414, L438, L446 (emits) | Security & Privacy | P0 | Order data, including diner details, can reach unauthenticated listeners. Whether it has been exploited is [NVE] | Remove the legacy emits; regression-test the kitchen privacy rule | Technical Lead | RM-0.4 | Code shows no order payload to the tenant room; QA regression R9 passes on staging | Open · Implemented but defective · Verified |
| VG-05 (C-03) | `GET /api/test-whatsapp/:phone` has no authentication and sends a WhatsApp message | `restaurant-server/server.js:151`; no auth middleware registered before it | Security & Privacy | P0 | Messaging cost abuse and spam under the business's sender identity | Remove the route (or restrict it to admins) | Technical Lead | RM-0.5 | Route returns 404/401 in production | Open · Implemented but defective · Verified |
| VG-06 (O-04) | Database backup configuration and restore capability are unknown | No backup config in repo; hosting dashboards not accessible | Operations | P0 | Possible permanent loss of client data; inability to recover from remediation mistakes | Confirm backup tier and take a verified backup **before** any remediation | Technical Lead | RM-0.6 | Backup evidence (date, scope) recorded; restore test scheduled | Open · Not Implemented · [NVE] |
| VG-41 (U-04) | No adopted incident-response procedure | No incident records or procedure in force | Security & Privacy | P0 | P0 risks cannot be handled consistently or defensibly | Adopt checklist 04 as the interim procedure | Managing Partner | RM-0.8 | Checklist approved; incident lead named | Open · Not Implemented · Verified |

### 3.2 P1 — Business foundation

| ID | Description | Evidence | Category | Priority | Business impact | Recommended action | Owner role | Target phase | Verification criteria | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| VG-07 (C-04) | In cloud mode the socket handshake checks Inactive status only in local mode; tokens are long-lived with no revocation | `sockets/socket.js:108–109`; `docs/system-design/22` R-04/R-05 | Security & Privacy | P1 | Deactivated staff may keep receiving live order events | Apply the Inactive check in both modes; token revocation design | Technical Lead | RM-1.10 | Deactivated test user is refused a socket on staging | Open · Implemented but defective · Verified |
| VG-10 (C-07) | Backend declares the `ISC` open-source licence; no LICENSE file in the repository | `restaurant-server/package.json:14`; no LICENSE file | Legal & Contracts | P1 | Ambiguous licence signal on a publicly visible repository [LGR] | Counsel advises on proprietary notice; apply it | Managing Partner | RM-1.8 | Licence decision recorded; notice applied | Open · Implemented but defective · Verified |
| VG-12 (G-01) | Admin Help page shows an incorrect company name (see AUD-02); the customer app shows "eZentix Labs" without "LLP" | `admin/src/pages/admin/HelpPage.jsx:31`; `customer/src/pages/ProfilePage.jsx` | Governance | P1 | Clients see an entity other than the contracting company | Code change to show eZentix Labs LLP (outside documentation scope) after legal identity check (MDR-01) | Technical Lead | RM-1.1 | Both apps show eZentix Labs LLP | Open · Partially Implemented · Verified |
| VG-13 (G-02) | Business documentation pack not approved; no policy in force | No approval record (Phase 1 README §5.1 blank) | Governance | P1 | Staff and clients have no authoritative rules | Approve Phase 2 pack; issue Phase 1 v0.2 | Managing Partner | RM-1.2 | Signed approval record | Open · Not Implemented · Verified |
| VG-14 (G-04) | Repository on a personal GitHub account; ownership of hosting, database, Firebase, PhonePe, domain and app-store accounts unknown | Remote URL owner; other accounts [NVE] | Governance | P1 | Company may not control its own production and IP | Create a company GitHub organisation; inventory and transfer accounts (MDR-10) | Managing Partner | RM-1.6 | Account register shows company ownership and break-glass holder for each | Open · Partially Implemented · Partially verified |
| VG-15 (G-05) | Key-person dependency: 166 of 174 commits by one author identity, 8 by a second identity (possibly the same person [NVE]) | `git shortlog -sn HEAD` | Governance | P1 | Loss of one person stops development, deployment and support | Shared credential vault, Partner break-glass, documentation, second developer (MDR-03) | Managing Partner | RM-1.3 | Break-glass access tested; second person can deploy | Open · Not Implemented · Verified |
| VG-18 (S-04) | No quotation register or approved quotation process | None in repo | Commercial | P1 | Inconsistent pricing; margin leakage | Adopt the quotation template and register after pricing approval (MDR-04) | Sales & Business Development | RM-1.4 | Every quote numbered and logged with its approval | Open · Not Implemented · [NVE] |
| VG-27 (Q-02) | Health of the automated quality gate on the current branch is unknown; failures recorded on other branches on 2026-11-19 | `discovery/fact_sheet.md` §7–8; not re-run in Phase 2 | Engineering & Release | P1 | CI cannot be enforced on a red gate | Run the gate; fix failures and lint/i18n errors | Technical Lead | RM-1.9 | All suites green on `main` | Open · Partially Implemented · [NVE] |
| VG-28 (Q-03) | No CI pipeline | `.github/workflows` absent (only unrelated hook scripts in `.github/`) | Engineering & Release | P1 | Regressions reach production undetected | Add CI with the commands in `CLAUDE.md` | Technical Lead | RM-1.9 | CI required on `main` | Open · Not Implemented · Verified |
| VG-30 (Q-05) | No release tags; deployed commit unknown | `git tag` → 0 tags | Engineering & Release | P1 | Cannot prove what code a client is running; slow rollback | Tag every deployment; keep a release log | Technical Lead | RM-1.9 | Tag exists for current production; release log started | Open · Not Implemented · Verified |
| VG-37 (C-09) | Diner-facing Terms, Privacy, Refund and Contact pages exist but are marked unreviewed | `customer/src/pages/PolicyPage.jsx` (`POLICY_REVIEWED = false`); routes `customer/src/App.jsx:99–102` | Legal & Contracts | P1 | Published policies may not reflect the business's commitments [LGR] | Owner and counsel review; then mark reviewed | Managing Partner | RM-1.7 | Reviewed wording approved; flag set by a developer | Open · Partially Implemented · Verified |
| VG-39 (U-01) | No signed client agreement, SLA or data-processing terms visible | None in repository; contracts may exist elsewhere | Legal & Contracts | P1 | Uncontracted liability, IP and data-protection position [LGR] | Confirm Client A status (MDR-08); counsel drafts templates | Managing Partner | RM-1.7 | Signed agreement (or written plan) on file for each client | Open · Not Implemented · [NVE] |
| VG-44 (P-02) | No access register; no evidence that onboarding/offboarding controls run | None in repo | People | P1 | Former staff or contractors may retain access | Start the access register; quarterly review **[MCR]** cadence | Technical Lead | RM-1.6 | Register lists every person × system | Open · Not Implemented · [NVE] |
| VG-52 (new) | No document-control system (IDs, versions, approvals, review dates) beyond the Phase 1 README | Phase 1 headers (AUD-12) | Governance | P1 | Policies drift; unclear which version is authoritative | Adopt doc 08 metadata and register | Managing Partner | RM-1.2 | Document register maintained; all documents carry metadata | Open · Partially Implemented · Verified |

### 3.3 P2 — Operational maturity

| ID | Description | Evidence | Category | Priority | Business impact | Recommended action | Owner role | Target phase | Verification criteria | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| VG-08 (C-05) | No security headers or global rate limiting; CORS allows any origin | `server.js:89–90` (`origin: "*"`); no helmet or limiter | Security & Privacy | P2 | Larger attack surface | Add headers, limiter on auth/order routes, origin allow-list | Technical Lead | RM-2.7 | Headers and limits present on staging | Open · Implemented but defective · Verified |
| VG-09 (C-06) | Dependency advisories (critical/high) recorded on 2026-11-19; current state not re-measured | `discovery/fact_sheet.md` §9 | Security & Privacy | P2 | Known vulnerable packages | Run `npm audit` per app; patch Critical/High | Technical Lead | RM-2.7 | Zero Critical in audit report | Open · Partially Implemented · [NVE] |
| VG-11 (C-08) | Security findings are not tracked to closure | Findings from 2026-10-01 still open in later audits | Security & Privacy | P2 | Known issues persist | Monthly security-findings review | Technical Lead | RM-2.7 | Findings list reviewed monthly with owners | Open · Partially Implemented · Partially verified |
| VG-17 (S-03) | No CRM or lead register | None in repo | Commercial | P2 | No pipeline visibility or forecasting | Select a tool (MDR-06); adopt stages | Sales & Business Development | RM-2.8 | Every lead logged with source and stage | Open · Not Implemented · [NVE] |
| VG-19 (S-05) | Website feature claims not reviewed against shipped features | Website not inspected | Commercial | P2 | Misrepresentation risk [LGR] | Technical review of ezentix.com claims | Product Owner | RM-2.8 | Review record; corrections published | Open · Not Implemented · [NVE] |
| VG-21 (D-01) | No signed requirements baseline (CRD) with acceptance criteria | Change tracker exists outside repo; no sign-off records | Delivery | P2 | Scope disputes; unclear acceptance | Use the CRD template for every engagement | Project Manager | RM-2.1 | Signed CRD per active engagement | Open · Partially Implemented · Partially verified |
| VG-22 (D-02) | Change requests not priced or approved before work | Change round report has no approval or price records | Delivery | P2 | Unpaid scope growth | CR log with written client approval | Project Manager | RM-2.1 | Each CR has approval before work starts | Open · Partially Implemented · Partially verified |
| VG-23 (D-04) | No project tracker visible | None in repo | Delivery | P2 | No visibility of progress or effort | Adopt the tracker template or tool (MDR-06) | Project Manager | RM-2.5 | Tracker updated weekly per project | Open · Not Implemented · [NVE] |
| VG-24 (D-05) | No UAT acceptance records | Only a client-side PhonePe UAT checklist | Delivery | P2 | Disputed acceptance | UAT sign-off form per release | Project Manager | RM-2.2 | Signed UAT for each client release | Open · Partially Implemented · Partially verified |
| VG-25 (D-06) | No project handover records | None in repo | Delivery | P2 | Unclear ownership of accounts and credentials after go-live | Use the handover checklist; retrospective for Client A | Project Manager | RM-2.5 | Signed checklist per client | Open · Not Implemented · [NVE] |
| VG-26 (D-07) | Release notes not standardised (one good example) | `docs/HOTEL_KHOAI_CHANGE_ROUND.md` final report | Delivery | P2 | Clients unaware of changes and actions | Release notes per production release | Project Manager | RM-2.2 | Notes issued for each tagged release | Open · Partially Implemented · Verified |
| VG-29 (Q-04) | No evidence of pull-request review or branch protection | No PR metadata locally; GitHub settings [NVE] | Engineering & Release | P2 | Unreviewed code reaches production | PR-only merges with protection (after VG-14) | Technical Lead | RM-2.2 | Protection rules on `main`; PR per merge | Open · Partially Implemented · Partially verified |
| VG-31 (Q-06) | No manual test cases or QA sign-off records | AI QA agent definitions only (`.claude/agents/`) | Engineering & Release | P2 | Defects reach clients | Regression test cases and QA report per release | QA Engineer | RM-2.2 | QA report attached to each release | Open · Partially Implemented · Verified |
| VG-33 (O-01) | Deployment process undocumented; hosting inferred, kitchen hosting unknown | `docs/system-design/17-…`; `kitchen/vercel.json` absent | Operations | P2 | Error-prone releases; unknown recovery path | Adopt deployment procedure; record hosting per component | Technical Lead | RM-2.2 | Hosting register complete; release checklist used | Open · Not Implemented · Partially verified |
| VG-34 (O-02 + S-06) | No staging or demo environment | No staging configuration in repo | Operations | P2 | UAT, demos and contractor work happen on production or nowhere | Approve and build staging with synthetic data (MDR-13) | Technical Lead | RM-2.6 | Staging live with separate secrets and data | Open · Not Implemented · Partially verified |
| VG-35 (O-03) | No uptime monitoring or error alerting | No monitoring dependency or config in repo; external monitors [NVE] | Operations | P2 | Outages found by clients; SLAs unmeasurable | Monitoring owner (MDR-14); monitor `/api/health` | Technical Lead | RM-2.4 | Alerts received in a test | Open · Not Implemented · Partially verified |
| VG-36 (O-05) | Print jobs older than 30 minutes are skipped without alerting staff | `services/printerDeviceService.js:93`; `print-service/src/config.js:48` | Operations | P2 | Lost paper KOTs during PC/printer outages | Alert on skipped jobs | Technical Lead | RM-2.4 | Skipped job raises a visible alert on staging | Open · Implemented but defective · Verified |
| VG-38 (C-10) | No defined data-export and deletion procedure at client exit | No export tool verified | Security & Privacy | P2 | Cannot honour exit or data-protection obligations [LGR] | Manual export procedure; retention policy (MDR-16) | Technical Lead | RM-2.5 | Procedure tested on staging | Open · Not Implemented · [NVE] |
| VG-40 (U-02) | Support tickets are stored inside each client's database; there is no vendor-side console, priority, assignee or SLA timestamp | `restaurant-server/routes/supportRoutes.js` (create and "my" only); `SupportTicket` schema statuses OPEN/RESOLVED | Support & Clients | P2 | The support team cannot see or measure client issues | Central help desk (MDR-06); interim manual log | Customer Support | RM-2.3 | All contacts logged centrally with priority | Open · Partially Implemented · Verified |
| VG-42 (U-05) | Client communication not standardised | Only ad hoc evidence | Support & Clients | P2 | Inconsistent client experience | Adopt templates after support-tier decision | Project Manager | RM-2.3 | Templates in use for status, release, maintenance | Open · Partially Implemented · Partially verified |
| VG-43 (U-06) | No client or renewal register | None in repo | Support & Clients | P2 | Missed renewals | Create a register | Finance & Administration | RM-2.3 | Register lists all clients and renewal dates | Open · Not Implemented · [NVE] |
| VG-47 (F-01) | Invoicing and collections process unknown | None in repo | Finance | P2 | Cash-flow and GST compliance risk [LGR] | Confirm accounting tool (MDR-07); define flow | Finance & Administration | RM-2.8 | Invoices traceable to contracts and milestones | Open · Not Implemented · [NVE] |
| VG-50 (new) | No refund process; the product has no automatic refund and only logs paid-after-cancel cases to the server console | `services/paymentService.js:66, 313`; `services/payFirstService.js:26` | Finance | P2 | Diner refunds handled inconsistently; disputes | Refund policy (MDR-25); approval workflow; product alert later | Finance & Administration | RM-2.8 | Approved procedure; refunds logged | Open · Not Implemented · Verified |
| VG-51 (new) | No client offboarding procedure (termination, export, access removal, deletion) | Absent from Phase 1 pack | Support & Clients | P2 | Data-protection and access risk at contract end | Adopt the offboarding process (doc 06 §3.13) | Project Manager | RM-2.5 | Procedure approved and used | Open · Not Implemented · Verified |

### 3.4 P3 — Growth readiness

| ID | Description | Evidence | Category | Priority | Business impact | Recommended action | Owner role | Target phase | Verification criteria | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| VG-16 (G-03) | Reference PDF for the documentation structure is unavailable | File not found in workspace | Governance | P3 | Pack not compared against the intended reference | Provide the PDF; compare | Managing Partner | RM-3.7 | Comparison note filed | Open · Not Implemented · Verified |
| VG-20 (S-02) | No server-side tier or entitlement enforcement (relevant only if tiers are sold) | No entitlement layer found; draft mapping calls it a launch blocker | Commercial | P3 | Tiered pricing unenforceable | Decide on tiers (MDR-19) first | Product Owner | RM-3.5 | Decision recorded; build if required | Open · Not Implemented · Partially verified |
| VG-32 (Q-07) | Minimal frontend automated tests | Few test files in admin/waiter/kitchen/customer | Engineering & Release | P3 | UI regressions | Add tests for checkout, order edit, billing | Technical Lead | RM-3.6 | Tests in CI | Open · Partially Implemented · Verified |
| VG-45 (P-03) | No evidence of signed IP assignment from any external contributor. **Gate: must close before any contractor starts work** | None in repo | People | P3 | Company may not own contractor-written code [LGR] | Counsel drafts NDA and services agreement (MDR-17) | Managing Partner | RM-3.1 | Signed agreements on file before access is granted | Open · Not Implemented · [NVE] |
| VG-46 (P-04) | No performance-management process | None in repo | People | P3 | Unclear expectations as the team grows | Adopt the framework when there are ≥2 employees **[MCR]** | Managing Partner | RM-3.1 | First review cycle completed | Open · Not Implemented · [NVE] |
| VG-48 (F-02) | Infrastructure and pass-through costs not tracked per client | None in repo | Finance | P3 | Unknown margin per client | Tag vendor costs by deployment | Finance & Administration | RM-3.5 | Monthly cost per client reported | Open · Not Implemented · [NVE] |
| VG-49 (F-03) | No business KPI dashboard | None | Finance | P3 | Management decisions lack data | Start with available KPIs | Managing Partner | RM-3.4 | First monthly dashboard reviewed | Open · Not Implemented · Verified |

## 4. Items removed from the gap count

| Phase 1 ID | Reason | Now tracked as |
|---|---|---|
| Q-01 | Strength (engineering rulebook and architecture), not a gap | Review pack §3 |
| S-07 | Product constraint (one outlet per deployment), not a gap | Sales disclosure; MDR-18 |
| S-01 | Decision: pricing | MDR-04 |
| D-03 | Decision: Client A open product decisions | MDR-08 |
| O-06 | Decision: offline scope | MDR-09 |
| U-03 | Decision: support tiers and hours | MDR-05 |
| P-01 | Decision: team roster | MDR-03 |
| S-06 | Duplicate of O-02 | VG-34 |
