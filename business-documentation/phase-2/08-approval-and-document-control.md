# 08 — Approval & Document Control System

| Field | Value |
|---|---|
| Document ID | EZL-P2-08 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft) |
| Owner | Managing Partner (document-control owner) **[MCR]** |
| Reviewer | Project Manager; Technical Lead |
| Approver | Designated Partners |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | Annually |
| Classification | Internal |
| Status | Draft |

## 1. Purpose

This document defines **who approves what, with what evidence**, and how eZentix Labs LLP's business documents are identified, versioned, approved and reviewed.

## 2. General approval rules

1. Every approval is **written** (signature, email or recorded tool approval) and kept with the item it approves. A verbal approval is confirmed in writing within one business day **[MCR]**.
2. The preparer cannot be the sole approver of their own item (segregation; interim exceptions per [06 §4](06-company-operating-model.md#4-interim-operating-arrangement)).
3. Approval limits and thresholds marked **[MCR]** apply only once set by management (MDR-04, MDR-21).
4. Items involving legal terms carry **[LGR]** and need counsel's review before the business approver signs.
5. An approval is valid only for the version it names. Any change creates a new version requiring re-approval.

### 2.1 Generic flow

```mermaid
flowchart LR
    P["Prepare item and evidence"] --> R["Review"]
    R --> C{"Meets criteria?"}
    C -- "No" --> P
    C -- "Yes" --> L{"Legal terms involved?"}
    L -- "Yes" --> LR["Counsel review - LGR"]
    LR --> A["Approver decision"]
    L -- "No" --> A
    A --> D{"Approved?"}
    D -- "No" --> P
    D -- "Yes" --> REC["Record approval with version and date"]
```

## 3. Approval workflows

| Ref | Item | Trigger | Prepared by | Reviewed by | Approver | Evidence required | Record kept in |
|---|---|---|---|---|---|---|---|
| A-01 | Customer requirements (CRD) | Discovery complete | Project Manager | Technical Lead (feasibility) | Client signatory **and** Project Manager | CRD with IDs, acceptance criteria, exclusions; feasibility tags | Project folder |
| A-02 | Quotation | CRD baselined | Sales & BD | Finance & Admin (margin); Technical Lead (estimate) | Managing Partner (within limits **[MCR]**) | Costing sheet; signed estimate; discount approval if any | Quotation register |
| A-03 | Scope change (change request) | New or changed requirement after baseline | Project Manager | Technical Lead (impact) | Client **and** Managing Partner (if price or date changes) | CR record: effort, price, schedule impact | Change-request log |
| A-04 | Development completion | Feature complete | Developer | Reviewer other than the author | Technical Lead | Merged PR; tests passing; docs updated | Pull request / tracker |
| A-05 | QA sign-off | Release candidate on staging | QA Engineer | Technical Lead | QA Engineer (Technical Lead accepts any residual risk in writing) | QA report: gate results, regression, open defects | Release record |
| A-06 | Production release | QA signed; window agreed | Developer | QA Engineer | Technical Lead (co-signed by the Managing Partner while one person holds both developer and lead roles) | Backup confirmation; tag; rollback plan; release notes | Release log |
| A-07 | Client acceptance | UAT complete | Project Manager | Client testers | Client signatory | Signed UAT; known-issues list | Project folder |
| A-08 | Handover | Go-live stable | Project Manager | Technical Lead | Client signatory **and** Project Manager | Signed handover checklist (no credential values) | Project folder |
| A-09 | Invoice approval | Milestone accepted / billing date | Finance & Admin | Project Manager (milestone confirmed) | Managing Partner **[MCR threshold]** | Contract reference; acceptance record **[LGR: GST format via CA]** | Invoice register |
| A-10 | Refunds or discounts | Client request or negotiation | Finance & Admin / Sales & BD | Project Manager | Within Sales limit: Sales & BD; above: Managing Partner; below margin floor or refunds: Managing Partner **[MCR limits]** | Reason; amount; affected invoice or quote | Refund and discount log |
| A-11 | Security incident actions | Incident opened (checklist 04) | Incident Lead | Technical Lead / counsel **[LGR]** | Managing Partner (client-impacting containment, every external communication, closure) | Incident record; evidence log; counsel advice | Incident register (restricted) |

### 3.1 Additional conditions per workflow

| Ref | Condition |
|---|---|
| A-01 | No quotation or development before approval, except a demo on synthetic data |
| A-02 | Quote valid only for the period stated; re-approval after expiry |
| A-03 | Work starts only after written client approval; urgent safety or security fixes are exempt and logged |
| A-05 | A Critical or High defect blocks sign-off unless the Technical Lead accepts the risk in writing |
| A-06 | Deploy outside client service hours; verification per the approved smoke-test method (MDR-24) |
| A-08 | Credentials transferred only through a password-manager share or the platform's own ownership transfer |
| A-09 | No invoice without a contract or written acceptance reference |
| A-10 | Diner refunds for restaurant orders are the **restaurant's** action in its own payment-provider account; eZentix Labs LLP records only its support involvement (MDR-25) |
| A-11 | No message to clients, individuals, regulators or the public without Managing Partner approval and, for personal data, counsel review **[LGR]** |

## 4. Approval record format

| Field | Content |
|---|---|
| Approval ID | `APR-<YYYY>-<NNN>` |
| Workflow ref | A-01 … A-11 |
| Item and version | e.g. CRD-2027-004 v1.0 |
| Approver (role and name) | |
| Decision | Approved / Approved with conditions / Rejected |
| Conditions | |
| Date | |
| Evidence link | |

## 5. Document metadata standard

Every controlled document starts with this header table.

| Field | Rule |
|---|---|
| Document ID | Unique; scheme in §5.1; never reused |
| Document title | Short descriptive title |
| Version | `MAJOR.MINOR`; drafts are 0.x; first approval is 1.0; wording changes raise MINOR; policy changes raise MAJOR |
| Owner | Role (and name once assigned) responsible for content |
| Reviewer | Role that checks accuracy before approval |
| Approver | Role with authority to approve |
| Creation date | `YYYY-MM-DD` |
| Last updated | `YYYY-MM-DD` |
| Review date | Next scheduled review (at least annually) |
| Classification | Public / Internal / Confidential / Restricted |
| Status | Draft / In review / Approved / Superseded / Withdrawn |

### 5.1 Document ID scheme

| Prefix | Series |
|---|---|
| `EZL-BOD-nn` | Phase 1 business operations documents (00–16, GAP, RDM) |
| `EZL-TPL-xxx` | Templates |
| `EZL-P2-nn` | Phase 2 audit and readiness documents |
| `EZL-DGM-xxx` | Diagrams (proposed for the Phase 1 `.mmd` files, audit AUD-26) |
| `EZL-REC-xxx` | Records (approvals `APR`, incidents `INC`, decisions `MDR`) |

### 5.2 Classification

| Class | Examples | Handling |
|---|---|---|
| Public | Website copy, published policies | Approved before publication |
| Internal | Policies, templates, operating model | Staff only |
| Confidential | Audits, gap register, decision register, pricing, client documents | Need-to-know; never in public repositories |
| Restricted | Security remediation plan, incident records, key registers (names only) | Managing Partner and security owner only |

> **Note:** the Phase 1 and Phase 2 documents are stored inside the Zen OS repository, which is currently **publicly visible** (SR-06). Confidential and Restricted documents must not be committed or pushed there until visibility is decided (MDR-23), and should be held in a controlled document repository **[MCR]**.

### 5.3 Lifecycle

```mermaid
flowchart LR
    D["Draft"] --> IR["In review"]
    IR --> AP["Approved"]
    IR --> D
    AP --> RV["Scheduled review"]
    RV --> AP
    RV --> D
    AP --> SU["Superseded or withdrawn"]
```

## 6. Document register

Proposed owners are roles; names are assigned under MDR-03. Every status is **Draft** until MDR-22 is decided.

| Document ID | Title | Version | Proposed owner | Approver | Classification | Status | Review date |
|---|---|---|---|---|---|---|---|
| EZL-BOD (README) | Phase 1 pack index | 0.1 | Managing Partner | Designated Partners | Internal | Draft (v0.2 pending) | On approval |
| EZL-BOD-00 | Company Overview | 0.1 | Managing Partner | Designated Partners | Confidential | Draft (v0.2 pending) | On approval |
| EZL-BOD-01 | Business Process Flow | 0.1 | Managing Partner | Designated Partners | Internal | Draft | On approval |
| EZL-BOD-02 | Roles & Responsibilities | 0.1 | Managing Partner | Designated Partners | Internal | Draft (RACI superseded by EZL-P2-07 on approval) | On approval |
| EZL-BOD-03 | Departmental Policies | 0.1 | Managing Partner | Designated Partners | Internal | Draft | On approval |
| EZL-BOD-04 | Customer Requirement Document Standard | 0.1 | Project Manager | Technical Lead | Internal | Draft | On approval |
| EZL-BOD-05 | Pricing & Quotation Policy | 0.1 | Managing Partner | Designated Partners | Confidential | Draft | On approval |
| EZL-BOD-06 | Project Implementation | 0.1 | Technical Lead | Managing Partner | Internal | Draft | On approval |
| EZL-BOD-07 | Communication & Reporting Policy | 0.1 | Project Manager | Managing Partner | Internal | Draft | On approval |
| EZL-BOD-08 | Customer Agreement & Handover | 0.1 | Managing Partner | Designated Partners | Confidential | Draft **[LGR]** | On approval |
| EZL-BOD-09 | Organization Structure | 0.1 | Managing Partner | Designated Partners | Internal | Draft | On approval |
| EZL-BOD-10 | Employee Management SOP | 0.1 | Finance & Admin | Designated Partners | Internal | Draft **[LGR]** | On approval |
| EZL-BOD-11 | Developer SOP | 0.1 | Technical Lead | Technical Lead | Internal | Draft | On approval |
| EZL-BOD-12 | QA SOP | 0.1 | QA Engineer | Technical Lead | Internal | Draft | On approval |
| EZL-BOD-13 | Sales & Marketing SOP | 0.1 | Sales & BD | Managing Partner | Internal | Draft | On approval |
| EZL-BOD-14 | Customer Support SOP | 0.1 | Customer Support | Managing Partner | Internal | Draft | On approval |
| EZL-BOD-15 | Security & Deployment Policy | 0.1 | Technical Lead | Designated Partners | Confidential | Draft | On approval |
| EZL-BOD-16 | Performance & KPI Framework | 0.1 | Managing Partner | Designated Partners | Internal | Draft | On approval |
| EZL-BOD-GAP | Phase 1 Gap Analysis | 0.1 | Managing Partner | Designated Partners | Confidential | Superseded for statistics by EZL-P2-02 (on approval) | — |
| EZL-BOD-RDM | Phase 1 Improvement Roadmap | 0.1 | Managing Partner | Designated Partners | Confidential | Superseded by EZL-P2-09 (on approval) | — |
| EZL-TPL-CRD | Client Requirement Template | 0.1 | Project Manager | Managing Partner | Internal | Draft | On approval |
| EZL-TPL-QUO | Quotation Template | 0.1 | Sales & BD | Managing Partner | Internal | Draft | On approval |
| EZL-TPL-TRK | Project Tracker Template | 0.1 | Project Manager | Managing Partner | Internal | Draft | On approval |
| EZL-TPL-DLY | Daily Report Template | 0.1 | Project Manager | Managing Partner | Internal | Draft | On approval |
| EZL-TPL-MOM | Meeting Minutes Template | 0.1 | Project Manager | Managing Partner | Internal | Draft | On approval |
| EZL-TPL-HND | Handover Checklist | 0.1 | Project Manager | Technical Lead | Internal | Draft | On approval |
| EZL-P2-00 | Phase 2 Index | 0.1 | Managing Partner | Designated Partners | Confidential | Draft | On approval |
| EZL-P2-01 | Phase 1 Documentation Audit | 0.1 | Managing Partner | Managing Partner | Confidential | Draft | On approval |
| EZL-P2-02 | Validated Gap Register | 0.1 | Managing Partner | Managing Partner | Confidential | Draft | Monthly |
| EZL-P2-03 | Security Remediation Plan | 0.1 | Technical Lead | Managing Partner | Restricted | Draft | Weekly until P0 closed |
| EZL-P2-04 | Security Incident Response Checklist | 0.1 | Technical Lead | Managing Partner | Confidential | Draft | Annually |
| EZL-P2-05 | Management Decision Register | 0.1 | Managing Partner | Designated Partners | Confidential | Draft | Each management review |
| EZL-P2-06 | Company Operating Model | 0.1 | Managing Partner | Designated Partners | Internal | Draft | 6 months |
| EZL-P2-07 | RACI Responsibility Matrix | 0.1 | Managing Partner | Designated Partners | Internal | Draft | Annually |
| EZL-P2-08 | Approval & Document Control | 0.1 | Managing Partner | Designated Partners | Internal | Draft | Annually |
| EZL-P2-09 | Phase 2 Implementation Roadmap | 0.1 | Managing Partner | Designated Partners | Confidential | Draft | Monthly |
| EZL-P2-10 | Management Review Pack | 0.1 | Managing Partner | Designated Partners | Confidential | Draft | On approval |
