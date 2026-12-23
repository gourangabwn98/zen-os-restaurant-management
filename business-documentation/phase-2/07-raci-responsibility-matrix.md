# 07 — RACI Responsibility Matrix

| Field | Value |
|---|---|
| Document ID | EZL-P2-07 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Reviewer | Technical Lead; Project Manager |
| Approver | Designated Partners |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | On any change of roles, and annually |
| Classification | Internal |
| Status | Draft |
| Supersedes | Phase 1 Doc 02 §5, once approved |

## 1. Key

**R** = Responsible (does the work) · **A** = Accountable (owns the outcome and approves; exactly **one** per activity) · **C** = Consulted · **I** = Informed · **—** = not involved.

Role abbreviations: **MP** Managing Partner · **PO** Product Owner · **PM** Project Manager · **TL** Technical Lead · **DEV** Developer · **QA** QA Engineer · **SUP** Customer Support · **FIN** Finance & Administration · **SBD** Sales & Business Development.

## 2. Role staffing status

| Role | Evidence | Staffing status | Interim holder (proposal) |
|---|---|---|---|
| Managing Partner | LLP form implies Designated Partners | **Assignment required [MCR]** | — |
| Product Owner | None | **Hiring or assignment required [MCR]** | MP |
| Project Manager | None | **Hiring or assignment required [MCR]** | MP or TL |
| Technical Lead | One primary contributor does the technical work (git history) | **De facto filled; formal assignment required [MCR]** | — |
| Developer | Same contributor; three contractor roles planned, not evidenced | **De facto filled by TL; hiring required for a second developer [MCR]** | TL |
| QA Engineer | None (AI QA agents only) | **Hiring or assignment required [MCR]** | A reviewer other than the author, plus TL |
| Customer Support | Support channels exist in the product; staffing unknown | **Assignment required [MCR]** | TL |
| Finance & Administration | None | **Assignment required [MCR]** (external CA advised) | MP |
| Sales & Business Development | None | **Hiring or assignment required [MCR]** | MP |

When an interim holder covers a role, they carry that role's letters in the matrix below, and the segregation rule in [06 §4](06-company-operating-model.md#4-interim-operating-arrangement) applies.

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
| 14 | Client agreement signature **[LGR]** | A | — | I | C | — | — | — | C | R |
| 15 | Client onboarding and go-live plan | I | C | A | R | R | C | R | I | I |
| 16 | Architecture decisions | I | C | I | A | C | C | — | — | — |
| 17 | Development | — | I | I | A | R | C | — | — | — |
| 18 | Code review | — | — | — | A | R | C | — | — | — |
| 19 | Change-request logging and pricing | C | C | A | C | — | — | — | C | C |
| 20 | Change-request approval (eZentix side) | A | C | R | C | — | — | — | C | I |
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

## 4. Validation

**Rules applied:**

1. Every activity has exactly one **A**.
2. Every activity has at least one **R**, or the Accountable role also does the work (A implies R where no R is listed).
3. Approval activities (11, 13, 14, 20, 23, 34, 36) are not Accountable to the same role that does the work, except release approval (23), where the Technical Lead approves and a Developer deploys. While one person holds both roles, the Managing Partner co-signs (06 §4).
4. External communication during an incident (28) is Accountable to the Managing Partner only (closes audit AUD-14).

Validation results are recorded in the [Management Review Pack §11](10-management-review-pack.md#11-validation-record).
