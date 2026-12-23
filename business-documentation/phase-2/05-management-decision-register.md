# 05 — Management Decision Register

| Field | Value |
|---|---|
| Document ID | EZL-P2-05 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Reviewer | Technical Lead |
| Approver | Designated Partners |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | Every management review until all decisions are closed |
| Classification | Confidential |
| Status | Draft — **no decision below has been taken by this document** |

## 1. How to use

- This register lists decisions only management can make. It records evidence and, where the evidence supports one, a recommended option. **It does not decide anything.**
- "Options" are listed only where the repository or existing documents support them; otherwise the field says **[MCR]**.
- Status values: **Open** · **Partially decided** · **Decided** (with date and approver) · **Deferred** (with review date).
- When decided, fill in *Approval date* and *Notes*, and record the decision in the management review minutes.

## 2. Summary

| ID | Decision | Approver | Urgency | Status |
|---|---|---|---|---|
| MDR-23 | Repository visibility | Managing Partner | **Immediate** | Open |
| MDR-11 | Historical repository exposure and git-history remediation | Managing Partner (+ counsel) | **Immediate** | Open |
| MDR-12 | Backup and disaster-recovery policy | Managing Partner | **Immediate** (backup check) | Open |
| MDR-01 | Company and legal identity verification | Designated Partners | High | Partially decided |
| MDR-02 | Zen OS brand and IP ownership | Designated Partners | High | Partially decided |
| MDR-03 | Team roster and reporting structure | Designated Partners | High | Open |
| MDR-04 | Pricing and discount approval | Designated Partners | High | Open |
| MDR-05 | Support tiers and support hours | Managing Partner | High | Open |
| MDR-06 | CRM, project tracker and help-desk selection | Managing Partner | Medium | Open |
| MDR-07 | Accounting and invoicing process | Managing Partner | Medium | Open |
| MDR-08 | Client A contract and delivery status | Managing Partner | High | Open |
| MDR-09 | Offline mode as a commercial feature | Managing Partner | Medium | Open |
| MDR-10 | GitHub organisation and repository ownership | Designated Partners | High | Open |
| MDR-13 | Staging environment approval | Managing Partner | Medium | Open |
| MDR-14 | Production monitoring ownership | Managing Partner | Medium | Open |
| MDR-15 | Client onboarding and offboarding approval | Managing Partner | Medium | Open |
| MDR-16 | Data retention and deletion policy | Designated Partners | Medium | Open |
| MDR-17 | Contractor agreements and IP assignment | Designated Partners | High before any contractor starts | Open |
| MDR-18 | Service catalogue and product positioning | Designated Partners | Medium | Open |
| MDR-19 | Selling tiers (and building entitlement enforcement) | Managing Partner | Low | Open |
| MDR-20 | Hardware resale and certified hardware list | Managing Partner | Low | Open |
| MDR-21 | Business hours, communication cadence and operational defaults | Managing Partner | Medium | Open |
| MDR-22 | Adoption of the documentation pack and document ownership | Designated Partners | High | Open |
| MDR-24 | Production smoke-test method | Managing Partner | Medium | Open |
| MDR-25 | Refund policy and refund/discount approval authority | Managing Partner | Medium | Open |

## 3. Decision records

### MDR-01 — Company and legal identity verification

| Field | Detail |
|---|---|
| Decision statement | Confirm eZentix Labs LLP's registered particulars (LLPIN, registered office, GSTIN, PAN, Designated Partners) and confirm that no other entity contracts, invoices or owns IP for Zen OS |
| Why it matters | Agreements, quotations, invoices and in-app support details must name the correct legal entity |
| Options | n/a (verification) |
| Recommended option | Verify against registration records with counsel/CA **[LGR]**; then correct the in-app company name (VG-12) |
| Risk of delaying | Contracts may name the wrong party; clients see an incorrect company name in the admin Help page |
| Required approver | Designated Partners |
| Supporting evidence | Management instruction 2026-12-16 (company = eZentix Labs LLP; product = Zen OS); audit AUD-02; `admin/src/pages/admin/HelpPage.jsx:31` |
| Decision status | **Partially decided** — names confirmed by management instruction; registration particulars not verified |
| Approval date | |
| Notes | |

### MDR-02 — Zen OS brand and IP ownership

| Field | Detail |
|---|---|
| Decision statement | Confirm that eZentix Labs LLP owns the Zen OS name and software IP; decide on trademark search/registration; decide whether legacy internal names in package and executable names are retired |
| Why it matters | IP ownership underpins licensing, client contracts and any investment or sale |
| Options | Trademark: search and apply / defer **[LGR]**. Legacy names: rename in a future release / keep internally **[MCR]** |
| Recommended option | Counsel confirms copyright ownership, including both git author identities and any past contributors, before public marketing claims of ownership **[LGR]** |
| Risk of delaying | Ownership disputes; inability to enforce rights on a publicly visible codebase |
| Required approver | Designated Partners |
| Supporting evidence | `git shortlog` (two author identities); backend `"license": "ISC"`, no LICENSE file (VG-10); collaboration audit `IP_PROTECTION_REPORT.md` |
| Decision status | **Partially decided** — product name confirmed; ownership not verified |
| Approval date | |
| Notes | |

### MDR-03 — Team roster and reporting structure

| Field | Detail |
|---|---|
| Decision statement | Record who holds each role (Doc 07 role list), employment type and reporting lines |
| Why it matters | Every process, approval and RACI row depends on assigned people |
| Options | [MCR] |
| Recommended option | Complete the position register; nominate a break-glass holder among the Partners (key-person risk VG-15) |
| Risk of delaying | Approvals cannot be exercised; single point of failure persists |
| Required approver | Designated Partners |
| Supporting evidence | Commit history (one primary contributor); Phase 1 Doc 02 §2.2 (blank register) |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-04 — Pricing and discount approval

| Field | Detail |
|---|---|
| Decision statement | Approve the Zen OS price list, service rate card, margin floor, discount limits and payment-milestone structure |
| Why it matters | No quotation can be issued consistently without it (VG-18) |
| Options | Pricing models listed in Phase 1 Doc 05 §2 (subscription, one-time fees, fixed price, T&M, AMC); values **[MCR]** |
| Recommended option | None on values (no evidence base). A draft placeholder model exists outside the repository and must not be treated as approved |
| Risk of delaying | Inconsistent quotes; margin leakage; disputes |
| Required approver | Designated Partners |
| Supporting evidence | Phase 1 Doc 05; draft mapping (outside repo, "suggested placeholders") |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-05 — Support tiers and support hours

| Field | Detail |
|---|---|
| Decision statement | Define support tiers, business hours, after-hours SEV-1 cover, and response/resolution targets |
| Why it matters | Restaurants trade evenings, weekends and holidays; client agreements need defined commitments |
| Options | [MCR] (draft targets exist outside the repo) |
| Recommended option | Do not commit to targets until ticket tracking (MDR-06) and monitoring (MDR-14) exist to measure them |
| Risk of delaying | Unclear obligations; clients assume 24×7 support |
| Required approver | Managing Partner |
| Supporting evidence | VG-40; Phase 1 Doc 14 §4 (targets all [MCR]) |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-06 — CRM, project tracker and help-desk selection

| Field | Detail |
|---|---|
| Decision statement | Select the tools for leads/pipeline, project tracking and support tickets (may be one tool or shared spreadsheets initially) |
| Why it matters | Several gaps (VG-17, VG-23, VG-40) and the KPI dashboard depend on them |
| Options | [MCR] |
| Recommended option | Start with the simplest tool the team will actually use; the interim support log is needed immediately regardless |
| Risk of delaying | No visibility of pipeline, delivery or support |
| Required approver | Managing Partner |
| Supporting evidence | No tooling evidence in repo |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-07 — Accounting and invoicing process

| Field | Detail |
|---|---|
| Decision statement | Confirm the accounting system, invoice numbering, GST treatment and collections process |
| Why it matters | Revenue recognition, GST compliance and cash flow **[LGR]** (CA to confirm GST) |
| Options | [MCR] |
| Recommended option | CA-reviewed process linking each invoice to a contract and milestone |
| Risk of delaying | Compliance exposure; overdue receivables |
| Required approver | Managing Partner |
| Supporting evidence | VG-47; no evidence in repo |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-08 — Client A contract and delivery status

| Field | Detail |
|---|---|
| Decision statement | Confirm Client A's contract status, scope baseline and acceptance status, and decide the four open product questions recorded in the change round (ORD-01 manager override after KOT; EMP-02 leave carry-forward cap; INV-02 system bill-number marker; AUD-01 pure-veg mode) |
| Why it matters | The only evidenced live client; obligations, payment and data-protection roles depend on it |
| Options | For the four product questions: as listed in `docs/HOTEL_KHOAI_CHANGE_ROUND.md` (owner decisions section) |
| Recommended option | Confirm the contract first; assign an owner and date to each product question |
| Risk of delaying | Uncontracted delivery; open questions block related development |
| Required approver | Managing Partner |
| Supporting evidence | `docs/HOTEL_KHOAI_CHANGE_ROUND.md`; SR-04 |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-09 — Offline mode as a commercial feature

| Field | Detail |
|---|---|
| Decision statement | Decide whether any offline capability may be offered or sold, and with what scope |
| Why it matters | Selling an incomplete capability creates misrepresentation risk **[LGR]** |
| Options | (a) Not offered; disclose that cloud mode needs internet. (b) Offered later, once a defined scope is implemented and approved. Scope options are documented in `docs/offline-edition/` and `docs/system-design/14` |
| Recommended option | (a) until the approved scope is implemented and tested. The evidence shows the Offline Edition is partially built, sync is not approved, and the scope conflict is unresolved |
| Risk of delaying | Sales may promise offline operation informally |
| Required approver | Managing Partner (with Technical Lead) |
| Supporting evidence | `docs/system-design/00` §8; `docs/system-design/25` (offline rows) |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-10 — GitHub organisation and repository ownership

| Field | Detail |
|---|---|
| Decision statement | Decide whether to create a company-owned GitHub organisation and transfer the Zen OS repository into it; set access governance (2FA, base permissions, branch protection) |
| Why it matters | Company control of its IP and deployment pipeline (VG-14) |
| Options | (a) Company organisation (paid plan needed for branch protection on private repos); (b) keep the personal account |
| Recommended option | (a), per `docs/developer-collaboration-audit/REPOSITORY_ISOLATION_STRATEGY.md` |
| Risk of delaying | IP and access controlled by an individual account; contractor plans blocked |
| Required approver | Designated Partners |
| Supporting evidence | Remote URL (personal account); collaboration audit |
| Decision status | Open |
| Approval date | |
| Notes | Sequence after MDR-23 |

### MDR-11 — Historical repository exposure and git-history remediation

| Field | Detail |
|---|---|
| Decision statement | Approve the remediation approach for credentials and personal data committed in archives, including whether to rewrite git history |
| Why it matters | Rewriting history is disruptive and irreversible for collaborators, and does not remove copies already taken |
| Options | (a) Rotate the credentials and remove the archives from the current tree; leave history. (b) (a) plus rewriting history and re-cloning everywhere. (c) (a) plus starting a fresh repository from a clean snapshot and archiving the old one privately |
| Recommended option | Rotation (part of every option) is needed regardless; choose between (a), (b) and (c) **after** visibility is decided (MDR-23), evidence is preserved and counsel has assessed the personal-data exposure **[LGR]** |
| Risk of delaying | Credentials remain usable; data remains exposed |
| Required approver | Managing Partner (with counsel) |
| Supporting evidence | SR-01; commits `28cbf9f`, `d6da6f6` |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-12 — Backup and disaster-recovery policy

| Field | Detail |
|---|---|
| Decision statement | Set backup frequency, retention, recovery point and recovery time objectives, and restore-test cadence for cloud and on-premises deployments |
| Why it matters | Backup status is unknown (VG-06); remediation and incidents need a recovery path |
| Options | [MCR] (depends on the hosting tier, which is [NVE]) |
| Recommended option | Immediately confirm that a verified backup exists; set the policy within the business-foundation phase |
| Risk of delaying | Permanent data loss for a client |
| Required approver | Managing Partner |
| Supporting evidence | `docs/system-design/17` (backups UNKNOWN); `docs/offline-edition/11` (manual local backup) |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-13 — Staging environment approval

| Field | Detail |
|---|---|
| Decision statement | Approve a staging environment (separate database, authentication project, secrets and payment sandbox) and its running cost |
| Why it matters | UAT, demos, QA and any contractor work need a safe environment (VG-34) |
| Options | [MCR] on hosting and cost |
| Recommended option | Approve, per `docs/developer-collaboration-audit/DEVELOPMENT_ENVIRONMENT_STRATEGY.md` |
| Risk of delaying | Testing happens on production, or not at all |
| Required approver | Managing Partner |
| Supporting evidence | VG-34 |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-14 — Production monitoring ownership

| Field | Detail |
|---|---|
| Decision statement | Name who owns uptime and error monitoring, who receives alerts (including out of hours), and the tool |
| Why it matters | Outages are currently discovered by clients (VG-35) |
| Options | [MCR] |
| Recommended option | Technical Lead owns monitoring; the alert route includes a second person once one exists |
| Risk of delaying | Long, unmeasured outages; SLAs impossible |
| Required approver | Managing Partner |
| Supporting evidence | `/api/health` exists; no monitoring configuration in repo |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-15 — Client onboarding and offboarding approval

| Field | Detail |
|---|---|
| Decision statement | Approve the onboarding and offboarding processes (operating model §3.5 and §3.13), including who authorises go-live and contract exit actions |
| Why it matters | Account ownership, credentials and data handling at the start and end of a relationship |
| Options | As drafted, or amended |
| Recommended option | Approve as drafted, after the support-tier and retention decisions |
| Risk of delaying | Inconsistent setups; data left behind at contract end |
| Required approver | Managing Partner |
| Supporting evidence | VG-25, VG-51 |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-16 — Data retention and deletion policy

| Field | Detail |
|---|---|
| Decision statement | Set retention periods for client operational data, diner personal data, staff data, logs, backups, contracts and financial records; define deletion at contract end |
| Why it matters | Data-protection and tax-record obligations **[LGR]** |
| Options | [LGR] |
| Recommended option | Counsel and CA advise; the policy then drives the export/deletion procedure (VG-38) |
| Risk of delaying | Over-retention or premature deletion |
| Required approver | Designated Partners |
| Supporting evidence | Phase 1 Doc 07 §9 and Doc 08 §7 (all periods [MCR]) |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-17 — Contractor agreements and IP assignment

| Field | Detail |
|---|---|
| Decision statement | Approve the contractor legal pack (NDA, services agreement with written IP assignment, confidentiality, AI-tool and data clauses) and decide whether and when to engage the three planned contractor roles |
| Why it matters | Without a written assignment the company may not own contractor-written code **[LGR]** |
| Options | Engage now / after foundations / not at all |
| Recommended option | No engagement before the legal pack is signed, the repository is private and isolated, and staging exists (collaboration audit prerequisites) |
| Risk of delaying | Roadmap capacity; but engaging early risks IP and exposure |
| Required approver | Designated Partners |
| Supporting evidence | `docs/developer-collaboration-audit/*`; VG-45 |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-18 — Service catalogue and product positioning

| Field | Detail |
|---|---|
| Decision statement | Define the services eZentix Labs LLP offers (Zen OS subscription; implementation; customisation; any other development services) and how single-outlet deployments are positioned for multi-outlet prospects |
| Why it matters | Sales, pricing and marketing scope |
| Options | [MCR] |
| Recommended option | Disclose the one-outlet-per-deployment constraint in all sales material |
| Risk of delaying | Overselling to chains |
| Required approver | Designated Partners |
| Supporting evidence | Single-database architecture (`CLAUDE.md`, rule 1) |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-19 — Selling tiers and entitlement enforcement

| Field | Detail |
|---|---|
| Decision statement | Decide whether Zen OS will be sold in feature tiers; if yes, approve building server-side entitlement enforcement |
| Why it matters | Tiers cannot be enforced today (VG-20) |
| Options | (a) Single plan; (b) tiers with enforcement built first |
| Recommended option | [MCR] |
| Risk of delaying | Low until tiers are marketed |
| Required approver | Managing Partner |
| Supporting evidence | Draft mapping (outside repo) calls enforcement a launch blocker |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-20 — Hardware resale and certified hardware list

| Field | Detail |
|---|---|
| Decision statement | Decide whether eZentix Labs LLP resells printers and PCs, and which models are supported |
| Why it matters | Support scope and liability for on-site hardware |
| Options | Resell / recommend only / client-procured |
| Recommended option | [MCR] |
| Risk of delaying | Unbounded hardware support |
| Required approver | Managing Partner |
| Supporting evidence | `print-service/README.md` (LAN, USB, USB direct) |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-21 — Business hours, communication cadence and operational defaults

| Field | Detail |
|---|---|
| Decision statement | Approve or amend the recommended defaults in Phase 1 (acknowledgement times, maintenance-notice period, incident-report deadline, review turnaround, reporting times, screen-lock and access-review cadence, hiring triggers) |
| Why it matters | Phase 1 stated these as policy without approval (audit AUD-05) |
| Options | Approve the defaults / amend them |
| Recommended option | [MCR] |
| Risk of delaying | Staff follow unapproved commitments, or none |
| Required approver | Managing Partner |
| Supporting evidence | Audit AUD-05, AUD-19 |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-22 — Adoption of the documentation pack and document ownership

| Field | Detail |
|---|---|
| Decision statement | Approve the Phase 2 pack, appoint an owner for each document, and authorise the Phase 1 v0.2 corrections listed in the audit |
| Why it matters | No policy is in force until approved (VG-13) |
| Options | Approve / approve with amendments / reject |
| Recommended option | Approve the document-control system (Doc 08) first, then the remaining documents |
| Risk of delaying | No authoritative operating rules |
| Required approver | Designated Partners |
| Supporting evidence | Audit AUD-12, AUD-17 |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-23 — Repository visibility

| Field | Detail |
|---|---|
| Decision statement | Decide whether the Zen OS repository should remain publicly visible |
| Why it matters | The public repository exposes credentials, customer data, security findings and core IP (SR-06) |
| Options | (a) Make private now (after evidence capture); (b) keep public, with sensitive material and history cleaned first |
| Recommended option | (a). The repository contains confidential IP per the collaboration audit, and visibility is the largest single factor in exposure |
| Risk of delaying | Every hour the material stays public increases exposure |
| Required approver | Managing Partner |
| Supporting evidence | `gh repo view` → PUBLIC (2026-12-16); SR-01 to SR-03 |
| Decision status | Open |
| Approval date | |
| Notes | Preserve visibility and traffic evidence first (checklist 04 §4) |

### MDR-24 — Production smoke-test method

| Field | Detail |
|---|---|
| Decision statement | Decide how a release is verified in production without distorting client data |
| Why it matters | A real test order deducts stock, prints a KOT and counts as revenue (audit AUD-08) |
| Options | (a) Read-only checks (health, logins, menu load) only; (b) an agreed test order on a designated test item and table, then cancellation under an agreed procedure, with the client's consent |
| Recommended option | [MCR] with client consent; (a) needs no client involvement |
| Risk of delaying | Releases are either unverified or distort reports |
| Required approver | Managing Partner |
| Supporting evidence | `CLAUDE.md` (inventory deduction and order flow) |
| Decision status | Open |
| Approval date | |
| Notes | |

### MDR-25 — Refund policy and refund/discount approval authority

| Field | Detail |
|---|---|
| Decision statement | Define who approves refunds or credits to clients (eZentix Labs LLP fees) and how diner refunds for Zen OS online payments are handled and recorded |
| Why it matters | The product has no automatic refund; a paid-after-cancel case is only logged on the server (VG-50) |
| Options | [MCR] / [LGR] |
| Recommended option | Separate the two: (1) client fee refunds and credits under the discount matrix; (2) diner refunds are performed by the restaurant in its own payment-provider account, with a recorded procedure |
| Risk of delaying | Unrecorded refunds; disputes |
| Required approver | Managing Partner |
| Supporting evidence | `services/paymentService.js:66, 313`; `services/payFirstService.js:26` |
| Decision status | Open |
| Approval date | |
| Notes | |
