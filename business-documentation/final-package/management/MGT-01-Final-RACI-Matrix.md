# MGT-01 — Final RACI Matrix

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-MGT-01 |
| Document title | Final RACI Matrix |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Reviewer | Technical Lead; Project Manager |
| Approver | Designated Partners [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On any change of roles, and annually |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| Supersedes | `phase-2/07-raci-responsibility-matrix.md` (rows 1–39 carried over unchanged; rows 40–46 added) and Phase 1 Doc 02 §5 |

## 1. Key

**R** Responsible · **A** Accountable (exactly one per activity; where no R is shown, the A also does the work) · **C** Consulted · **I** Informed · **—** not involved.

**MP** Managing Partner · **PO** Product Owner · **PM** Project Manager · **TL** Technical Lead · **DEV** Developer · **QA** QA Engineer · **SUP** Customer Support · **FIN** Finance & Administration · **SBD** Sales & Business Development.

## 2. Role staffing (existing vs proposed)

| Role | Status | Interim holder (proposal) |
|---|---|---|
| Managing Partner | Exists by legal form; holder not recorded [MCR] | — |
| Technical Lead / Developer | **Exists de facto** (one primary contributor in git history); formal assignment [MCR] | — |
| Product Owner | Proposed — hire or assign [MCR] | MP |
| Project Manager | Proposed — hire or assign [MCR] | MP or TL |
| QA Engineer | Proposed — hire or assign [MCR] | Reviewer other than the author, plus TL |
| Customer Support | Proposed — assign [MCR] | TL |
| Finance & Administration | Proposed — assign [MCR]; external Chartered Accountant advised | MP |
| Sales & Business Development | Proposed — hire or assign [MCR] | MP |

When one person holds several roles, segregation still applies: the author of a change, invoice or payment record is not its only approver; the Managing Partner provides the second approval or records an exception.

## 3. Matrix

| # | Activity | MP | PO | PM | TL | DEV | QA | SUP | FIN | SBD |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Company strategy and annual budget | A | C | I | C | — | — | — | C | C |
| 2 | Approve business policies and documents | A | C | C | C | I | I | I | C | I |
| 3 | Maintain the document register | A | — | R | C | — | — | — | — | — |
| 4 | Product backlog and roadmap | C | A | C | R | C | C | C | — | C |
| 5 | Feature-status list for sales | I | A | — | R | — | — | — | — | I |
| 6 | Lead capture and qualification | I | C | — | — | — | — | — | — | A |
| 7 | Product demo (synthetic data) | — | C | — | C | — | — | — | — | A |
| 8 | Requirement collection (CRD) | I | C | A | C | — | C | — | — | C |
| 9 | Technical feasibility and estimate | I | C | C | A | R | C | — | — | I |
| 10 | Quotation preparation | C | — | C | C | — | — | — | R | A |
| 11 | Quotation approval | A | — | — | C | — | — | — | C | R |
| 12 | Discount within Sales limit | I | — | — | — | — | — | — | C | A |
| 13 | Discount above Sales limit | A | — | — | — | — | — | — | C | R |
| 14 | Client agreement signature [LGR] | A | — | I | C | — | — | — | C | R |
| 15 | Client onboarding and go-live plan | I | C | A | R | R | C | R | I | I |
| 16 | Architecture decisions | I | C | I | A | C | C | — | — | — |
| 17 | Development | — | I | I | A | R | C | — | — | — |
| 18 | Code review | — | — | — | A | R | C | — | — | — |
| 19 | Change-request logging and pricing | C | C | A | C | — | — | — | C | C |
| 20 | Change-request approval (eZentix Labs LLP side) | A | C | R | C | — | — | — | C | I |
| 21 | QA testing and QA sign-off | — | I | I | C | C | A | — | — | — |
| 22 | Client UAT coordination | — | C | A | C | C | R | — | — | I |
| 23 | Production release approval | I | I | C | A | R | C | I | — | — |
| 24 | Release notes to client | — | C | A | R | — | — | I | — | — |
| 25 | Project handover | I | — | A | R | C | — | R | I | — |
| 26 | Support ticket handling | — | I | I | C | C | — | A | — | — |
| 27 | Security incident response | A | — | I | R | R | — | C | — | — |
| 28 | External communication during an incident | A | — | — | C | — | — | C | — | — |
| 29 | Access grant and revocation | C | — | — | A | — | — | — | I | — |
| 30 | Credential rotation | I | — | — | A | R | — | I | — | — |
| 31 | Backup and restore testing | I | — | — | A | R | — | — | — | — |
| 32 | Production monitoring | I | — | — | A | R | — | I | — | — |
| 33 | Invoice preparation | I | — | C | — | — | — | — | A | — |
| 34 | Invoice approval | A | — | C | — | — | — | — | R | I |
| 35 | Collections and overdue follow-up | I | — | — | — | — | — | — | A | C |
| 36 | Client refunds and credits | A | — | C | — | — | — | — | R | C |
| 37 | Client offboarding | C | — | A | R | — | — | R | R | — |
| 38 | Employee and contractor onboarding/offboarding | A | — | — | R | — | — | — | R | — |
| 39 | Monthly management review and KPI dashboard | A | R | R | R | — | — | C | R | C |
| 40 | Client training | I | C | C | C | — | — | A | — | — |
| 41 | Complaint handling and escalation | C | — | A | C | — | — | R | C | I |
| 42 | Contract renewal | C | — | C | — | — | — | C | R | A |
| 43 | Expense approval | A | — | — | C | — | — | — | R | — |
| 44 | Contractor engagement decision | A | — | C | R | — | — | — | C | — |
| 45 | Incident closure approval | A | — | — | R | — | — | — | — | — |
| 46 | Risk register review | A | C | R | R | — | — | — | C | — |

## 4. Validation

Checked on 2026-12-16: 46 activities, each with exactly one A. Approval activities (11, 13, 14, 20, 34, 36, 43, 45) have a different Responsible role from the Accountable approver.
