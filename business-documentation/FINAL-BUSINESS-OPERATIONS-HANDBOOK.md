# eZentix Labs LLP — Final Business Operations Handbook

> **DRAFT — MANAGEMENT APPROVAL REQUIRED.** Nothing in this handbook is in force until approved by the Designated Partners (decision MDR-22).
>
> Items marked **[LGR]** require **LEGAL REVIEW** before use.

| Field | Value |
|---|---|
| Document ID | EZL-HBK-01 |
| Document title | Final Business Operations Handbook |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Reviewer | Technical Lead; Project Manager |
| Approver | Designated Partners [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | Annually, and after any major change |
| Classification | Internal (no Restricted detail is included; incident evidence is in the Restricted management folder) |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

**Markers used throughout:** **[MCR]** Management Confirmation Required · **[LGR]** Legal Review Required · **[NVE]** Not Verifiable from existing evidence · **[TBD]** to be supplied later.

**This is the primary business reference.** Detailed procedures, policies, templates, registers and product documents are in [`final-package/`](final-package/README.md). Original Phase 1 documents are in [`archive/phase-1-originals/`](archive/phase-1-originals/README.md); the Phase 2 audit is in [`phase-2/`](phase-2/README.md).

## Contents

1. [Company Introduction](#chapter-1--company-introduction)
2. [Business Model](#chapter-2--business-model)
3. [Organizational Structure](#chapter-3--organizational-structure)
4. [Complete Business Workflow](#chapter-4--complete-business-workflow)
5. [Sales and Business Development](#chapter-5--sales-and-business-development)
6. [Client Management](#chapter-6--client-management)
7. [Product Development](#chapter-7--product-development)
8. [Zen OS Product Operations](#chapter-8--zen-os-product-operations)
9. [Quality Assurance](#chapter-9--quality-assurance)
10. [Customer Support](#chapter-10--customer-support)
11. [Finance and Administration](#chapter-11--finance-and-administration)
12. [Human Resources and Contractors](#chapter-12--human-resources-and-contractors)
13. [Security and Data Protection](#chapter-13--security-and-data-protection)
14. [Management and Reporting](#chapter-14--management-and-reporting)
15. [Document Control](#chapter-15--document-control)
16. [Final Management Checklist](#chapter-16--final-management-checklist)

---

## Chapter 1 — Company Introduction

### 1.1 Company overview

**eZentix Labs LLP** is an Indian IT software development and technology company. Its software product is **Zen OS**, a restaurant operations platform. Its website is https://www.ezentix.com (the Zen OS customer app links to it with "Powered by eZentix Labs").

### 1.2 Company identity

| Item | Value | Status |
|---|---|---|
| Legal name | eZentix Labs LLP | Confirmed by management; registration not legally verified [LGR] |
| Legal form | Limited Liability Partnership | Registration details [TBD] |
| LLPIN, GSTIN, PAN, registered office | [TBD] | [MCR] MDR-01 |
| Designated Partners | [TBD] | [MCR] MDR-03 |
| Website | https://www.ezentix.com | Referenced in product code |

**Known inconsistency:** the Zen OS admin app's Help page names a different company as the support provider. This is a historical error recorded in the Phase 2 audit (`phase-2/01`, AUD-02) and needs a code correction (gap VG-12).

### 1.3 Vision and mission

- Vision: [TBD] [MCR] (MDR-27)
- Mission: [TBD] [MCR] (MDR-27)

### 1.4 Business objectives

No approved objectives exist [MCR]. Objectives evidenced by current work, for management to confirm:

1. Operate Zen OS reliably for existing restaurant clients.
2. Close the open security incident and establish company control of code, accounts and IP.
3. Formalise commercial terms (pricing, agreements, support tiers) before wider sales.

### 1.5 Product overview

**Zen OS** lets a single restaurant outlet take orders by table QR code or through waiters, run a live kitchen display, print KOTs and bills, take payments (cash, UPI, PhonePe gateway), and manage menu, tables, inventory and staff. See [Chapter 8](#chapter-8--zen-os-product-operations) and [`final-package/zen-os/`](final-package/zen-os/README.md).

### 1.6 Company and product relationship

- **eZentix Labs LLP is the company. Zen OS is a product of eZentix Labs LLP. Zen OS is never the company.**
- Agreements, quotations, invoices and policies name **eZentix Labs LLP**.
- Features, subscriptions, licensing, implementation and support of the software refer to **Zen OS**.
- Ownership of Zen OS IP (copyright, name) is **not legally verified** [LGR] (MDR-02). Package and executable names inside the code use an older internal name; renaming is a management decision [MCR].

---

## Chapter 2 — Business Model

### 2.1 Business services

| Service | Evidence | Status |
|---|---|---|
| Zen OS for restaurants (setup, operation, updates) | Repository; one evidenced client deployment ("Client A") | Operating; commercial terms [MCR] |
| Client-specific customisation of Zen OS | Documented client change round (`docs/HOTEL_KHOAI_CHANGE_ROUND.md`) | Evidenced once |
| Implementation services (setup, on-site printing, training) | Print-service releases, setup guides | Practised; not productised |
| Custom software development for other clients | Stated company type; no evidence in repository | [NVE] [MCR] (MDR-18) |

### 2.2 Zen OS product model

One deployment per restaurant outlet (one backend, one database). Restaurants use their own payment-gateway merchant accounts; **eZentix Labs LLP does not hold or settle diner funds** (regulatory position for counsel to confirm [LGR]).

### 2.3 Customer types

| Type | Fit |
|---|---|
| Single-outlet restaurants, cafés, hotel restaurants with table service | Primary fit |
| Takeaway and own home delivery | Supported (delivery production status [NVE]) |
| Multi-outlet chains wanting consolidated reporting | Poor fit today (separate deployments, no consolidated reporting) |
| Outlets without reliable internet | Poor fit (offline mode not offered) |

### 2.4 Revenue model

**No approved pricing exists** [MCR] (MDR-04). A draft model outside the repository contains placeholder prices only and is not approved. Possible models documented for management choice: subscription per outlet, one-time setup/training fees, fixed-price or time-and-materials custom work, annual maintenance, pass-through costs. Policy: [POL-11](final-package/policies/POL-11-Pricing-and-Discount-Policy.md).

### 2.5 Subscription or licensing model

Not approved [MCR]. Proposed principle: Zen OS clients receive a licence to use the service; no source code is transferred unless a contract says so [LGR] ([POL-13](final-package/policies/POL-13-Intellectual-Property-and-Ownership.md)). Feature tiers would need server-side enforcement that does not exist (MDR-19).

### 2.6 Implementation, support and hardware services

| Service | Status |
|---|---|
| Implementation (onboarding, configuration, print setup, training) | Procedures: [SOP-02](final-package/sops/SOP-02-Customer-Onboarding.md), [SOP-12](final-package/sops/SOP-12-Client-Training.md); fees [MCR] |
| Support | Channels exist; tiers, hours and targets not approved [MCR] (MDR-05) |
| Hardware resale | Not decided [MCR] (MDR-20) |

---

## Chapter 3 — Organizational Structure

### 3.1 Existing vs proposed

| Role | Existing? | Notes |
|---|---|---|
| Designated Partners / Managing Partner | Exists by legal form; holders [TBD] | MDR-03 |
| Technical Lead / Developer | **Exists de facto**: one primary contributor (166 of 174 commits by one author identity; 8 by a second identity, possibly the same person [NVE]) | Key-person risk RSK-05 |
| Product Owner, Project Manager, QA Engineer, Customer Support, Finance & Administration, Sales & Business Development | **Proposed** — not evidenced | Interim holders in [MGT-01](final-package/management/MGT-01-Final-RACI-Matrix.md) |
| External contractors (offline sync, Android printing, payments) | Planned in internal audits; not evidenced as engaged | Only after MDR-17 |

### 3.2 Management responsibilities

Designated Partners: strategy, legal and financial accountability, policy approval, hiring, contracts. Managing Partner: day-to-day running, approvals under [MGT-04](final-package/management/MGT-04-Approval-Authority-Matrix.md), monthly management review, final escalation.

### 3.3 Departments and reporting

```mermaid
flowchart TD
    DP["Designated Partners"] --> MP["Managing Partner"]
    MP --> TL["Technical Lead"]
    MP --> PO["Product Owner"]
    MP --> PM["Project Manager"]
    MP --> SBD["Sales and Business Development"]
    MP --> FIN["Finance and Administration"]
    TL --> DEV["Developers"]
    TL --> QA["QA Engineer"]
    PM --> SUP["Customer Support and Implementation"]
```

This is the **proposed** structure; reporting cadence is in [MGT-02](final-package/management/MGT-02-Organization-and-Reporting-Model.md).

### 3.4 Role descriptions

| Role | Purpose | Key responsibilities |
|---|---|---|
| Managing Partner | Runs the business | Approvals, client relationships, pricing, management review, incident communications |
| Product Owner | Owns Zen OS direction | Backlog, roadmap, feature-status list, product documentation |
| Project Manager | Delivers projects | Requirements (BA function), plans, change control, UAT, handover, offboarding |
| Technical Lead | Owns technology and security | Architecture, estimates, code review, release approval, access, backups, monitoring, incident lead (default) |
| Developer | Builds software | Development per `CLAUDE.md`, tests, documentation |
| QA Engineer | Verifies quality | Test cases, regression, QA sign-off |
| Customer Support | Keeps clients running | Support log, triage, training, runbooks |
| Finance & Administration | Money and compliance | Invoices, collections, refunds, expenses, records, HR administration |
| Sales & Business Development | Revenue | Leads, demos, quotations, renewals |

### 3.5 RACI overview

Full matrix with 46 activities: [MGT-01](final-package/management/MGT-01-Final-RACI-Matrix.md). Highlights: the Managing Partner is accountable for approvals with financial, legal or external effect; the Technical Lead for development, releases, access, backups and monitoring; the Project Manager for requirements, change control, onboarding, handover and offboarding.

### 3.6 Hiring and role assignment

All roles need holders confirmed [MCR]. Proposed hiring order: support/implementation → second developer → sales → part-time QA → project manager. Hiring follows [SOP-18](final-package/sops/SOP-18-Employee-Onboarding.md).

---

## Chapter 4 — Complete Business Workflow

```mermaid
flowchart TD
    A["Lead generation"] --> B["Lead qualification"]
    B --> C{"Qualified?"}
    C -- "No" --> Z["Record reason"]
    C -- "Yes" --> D["Customer discussion and demo"]
    D --> E["Requirement collection"]
    E --> F["Requirement approval - CRD signed"]
    F --> G["Quotation and approval"]
    G --> H{"Client accepts?"}
    H -- "No" --> Z
    H -- "Yes" --> I["Agreement signed and advance received"]
    I --> J["Project onboarding"]
    J --> K["Development or configuration"]
    K --> L["Testing - QA sign-off"]
    L --> M["Client approval - UAT"]
    M --> N["Deployment"]
    N --> O["Training"]
    O --> P["Handover"]
    P --> Q["Billing"]
    Q --> R["Customer support"]
    R --> S{"Renew or change?"}
    S -- "Change" --> E
    S -- "Renew" --> G
    S -- "Exit" --> T["Offboarding"]
```

| Stage | Owner | Procedure | Template | Approval |
|---|---|---|---|---|
| Lead generation and qualification | Sales & BD | [SOP-01](final-package/sops/SOP-01-Lead-Management.md) | [TPL-01](final-package/templates/TPL-01-Lead-Information-Form.md) | — |
| Customer discussion / demo | Sales & BD | SOP-01 | [TPL-03](final-package/templates/TPL-03-Product-Demonstration-Checklist.md) | — |
| Requirement collection and approval | Project Manager | [SOP-03](final-package/sops/SOP-03-Requirement-Collection.md) | [TPL-02](final-package/templates/TPL-02-Customer-Requirement-Document.md) | A-01 |
| Quotation | Sales & BD | [SOP-04](final-package/sops/SOP-04-Quotation-Preparation.md) | [TPL-04](final-package/templates/TPL-04-Quotation.md), [TPL-05](final-package/templates/TPL-05-Project-Proposal.md) | A-02 |
| Agreement | Managing Partner | [SOP-05](final-package/sops/SOP-05-Agreement-Approval.md) | [TPL-06](final-package/templates/TPL-06-Agreement-Review-Checklist.md) | A-12 [LGR] |
| Project onboarding | Project Manager | [SOP-02](final-package/sops/SOP-02-Customer-Onboarding.md), [SOP-06](final-package/sops/SOP-06-Project-Planning.md) | [TPL-07](final-package/templates/TPL-07-Client-Onboarding-Form.md), [TPL-08](final-package/templates/TPL-08-Project-Plan.md) | — |
| Development | Technical Lead | [SOP-07](final-package/sops/SOP-07-Development.md), [SOP-08](final-package/sops/SOP-08-Code-Review.md) | [TPL-09](final-package/templates/TPL-09-Task-Tracker.md) | A-04 |
| Testing | QA Engineer | [SOP-09](final-package/sops/SOP-09-QA-and-Testing.md) | [TPL-11](final-package/templates/TPL-11-QA-Test-Case.md) | A-05 |
| Client approval | Project Manager | SOP-09 | [TPL-12](final-package/templates/TPL-12-UAT-Sign-off.md) | A-07 |
| Deployment | Technical Lead | [SOP-10](final-package/sops/SOP-10-Release-Management.md), [SOP-11](final-package/sops/SOP-11-Production-Deployment.md) | [TPL-13](final-package/templates/TPL-13-Release-Approval.md), [TPL-14](final-package/templates/TPL-14-Deployment-Checklist.md) | A-06 |
| Training | Customer Support | [SOP-12](final-package/sops/SOP-12-Client-Training.md) | [TPL-15](final-package/templates/TPL-15-Customer-Training-Checklist.md) | — |
| Handover | Project Manager | SOP-02 | [TPL-16](final-package/templates/TPL-16-Handover-Document.md) | A-08 |
| Billing | Finance | [SOP-16](final-package/sops/SOP-16-Billing-and-Payment.md) | [TPL-20](final-package/templates/TPL-20-Invoice-Checklist.md) | A-09 |
| Customer support | Customer Support | [SOP-13](final-package/sops/SOP-13-Customer-Support.md), [SOP-14](final-package/sops/SOP-14-Complaint-Escalation.md) | [TPL-17](final-package/templates/TPL-17-Support-Ticket.md) | — |
| Renewal | Sales & BD | SOP-04 (renewal quotation) | TPL-04 | A-02 |
| Offboarding | Project Manager | [SOP-23](final-package/sops/SOP-23-Customer-Offboarding.md) | [TPL-25](final-package/templates/TPL-25-Exit-Checklist.md) | A-17 [LGR] |

**Process controls:** no work before a signed agreement and advance; no promise of unimplemented features; every change through change control; client data used only for that client.

---

## Chapter 5 — Sales and Business Development

| Topic | Rule | Reference |
|---|---|---|
| Lead management | Every lead logged with ID, source and consent; tool [MCR] (MDR-06) | SOP-01, TPL-01 |
| Sales process | Lead → qualified → demo → requirements → proposal → negotiation → won/lost with reason | SOP-01 |
| Customer communication | Official channels only; commitments in writing | [POL-02](final-package/policies/POL-02-Communication-Policy.md) |
| Product demonstration | Demo environment with synthetic data only; feature-status list checked; constraints disclosed | TPL-03 |
| Requirement discovery | Discovery meeting → CRD | SOP-03 |
| Proposal preparation | Proposal + quotation from approved price list (none approved yet) | SOP-04, TPL-05 |
| Quotation approval | Managing Partner (A-02); discounts per A-10 | MGT-04 |
| Follow-up | Recorded in lead register; validity dates tracked [MCR: cadence] | SOP-01 |
| Sales handover | Signed agreement, quote, CRD, contacts and promises handed to Project Manager | SOP-02 |

**Must disclose:** one outlet per deployment; internet required in cloud mode; on-site Windows PC for printing; offline mode not offered; no aggregator/accounting/card-terminal integration.

---

## Chapter 6 — Client Management

| Topic | Rule | Reference |
|---|---|---|
| Customer onboarding | After signature and advance; account ownership recorded; new printer key per PC | SOP-02 |
| Client documentation | Project folder: CRD, quote, agreement, minutes, change log, UAT, handover | SOP-24 |
| Communication rules | Official channels; written confirmation of decisions; credentials never in plain text | POL-02 |
| Requirement confirmation | Signed CRD v1.0 before work | SOP-03 |
| Scope change | Logged, assessed, priced, approved in writing before work | [SOP-15](final-package/sops/SOP-15-Change-Request.md), [TPL-10](final-package/templates/TPL-10-Change-Request-Form.md) |
| Complaint handling | Logged, investigated, resolved in writing; financial remedies need approval | SOP-14 |
| Escalation | L1 Project Manager → L2 Managing Partner → L3 Designated Partners | SOP-14 |
| Client acceptance | UAT sign-off; known issues listed | TPL-12 |
| Client offboarding | Export, access removal, account transfer, lawful deletion | SOP-23 |

**Client A status:** the only evidenced live client; contract status unknown [MCR] (MDR-08).

---

## Chapter 7 — Product Development

| Topic | Rule | Reference |
|---|---|---|
| Product planning | One backlog; roadmap approved by Managing Partner | Phase 2 operating model §3.1 |
| Requirement management | Requirement IDs `AREA-NN` linked through tasks, PRs and tests | SOP-03 |
| Task management | Tracker with requirement IDs, estimates, actuals | TPL-09 |
| Development standards | `CLAUDE.md` is authoritative: single backend/DB; server-authoritative fields; canonical enums; idempotent atomic writes; role-scoped real-time rooms | SOP-07 |
| Code review | Reviewer other than author; Technical Lead for critical areas | SOP-08 |
| QA | Automated gate + functional + regression | SOP-09 |
| Release approval | QA + UAT + release approval; tag and release log | SOP-10 |
| Deployment | Backup first; outside service hours; verify; rollback plan | SOP-11 |
| Change management | Change requests approved before work | SOP-15 |
| Documentation | Update `CLAUDE.md` and ZEN docs with behaviour changes | [ZEN-12](final-package/zen-os/ZEN-12-Product-Documentation-Maintenance-Process.md) |

**Current engineering state:** no CI, no release tags, no staging; test pass status on the current branch not verified [NVE]. See [MGT-08](final-package/management/MGT-08-30-60-90-Day-Action-Plan.md).

---

## Chapter 8 — Zen OS Product Operations

| Topic | Summary | Reference |
|---|---|---|
| Product overview | Ordering, kitchen, billing, printing, payments, menu, tables, inventory, staff | [ZEN-01](final-package/zen-os/ZEN-01-Product-Overview.md) |
| Application components | Backend; admin, customer, waiter, kitchen web apps; rider app; print service; Offline Edition (partial) | [ZEN-02](final-package/zen-os/ZEN-02-Product-Architecture-Overview.md) |
| Roles | admin, manager, waiter, chef, inventory_manager, delivery, customer | [ZEN-03](final-package/zen-os/ZEN-03-Application-and-User-Roles.md) |
| Main workflows | Order state machine; send-to-kitchen with stock deduction and KOT; bill settlement | [ZEN-04](final-package/zen-os/ZEN-04-Main-Modules-and-Workflows.md) |
| Integrations | PhonePe, UPI link, Firebase, Twilio/MSG91, Cloudinary, Google, OCR, printers | [ZEN-05](final-package/zen-os/ZEN-05-Integration-Overview.md) |
| Implementation process | Prerequisites and steps | [ZEN-06](final-package/zen-os/ZEN-06-Customer-Implementation-Guide.md) |
| Customer setup and configuration | Settings live in the database | [ZEN-07](final-package/zen-os/ZEN-07-Customer-Configuration-Guide.md) |
| Training | Per-role sessions | [ZEN-08](final-package/zen-os/ZEN-08-Customer-Training-Guide.md) |
| Support | Runbook | [ZEN-09](final-package/zen-os/ZEN-09-Support-and-Troubleshooting-Guide.md) |
| Release management | Current state and required process | [ZEN-10](final-package/zen-os/ZEN-10-Release-and-Change-Management.md) |
| Product limitations | Must be disclosed | [ZEN-11](final-package/zen-os/ZEN-11-Known-Limitations.md) |

**Production status of every feature is Not verified**, because the deployed commit is unknown.

---

## Chapter 9 — Quality Assurance

| Topic | Rule |
|---|---|
| Test planning | Test cases linked to requirement IDs (TPL-11) |
| Test cases | Synthetic data only; payment tests only in provider sandbox |
| Regression testing | Critical flows listed in SOP-09 (ordering, kitchen, edits, payments, pay-first, coupons, printing, roles, kitchen privacy, menu, duty, languages) |
| UAT | Client tests against acceptance criteria; signs TPL-12 |
| Bug reporting | Steps, expected/actual, environment, evidence, severity |
| Severity | Critical (data loss, money, security, core flow blocked) · High (major feature broken, no workaround) · Medium (workaround exists) · Low (cosmetic) |
| Release sign-off | Critical/High block release unless Technical Lead accepts risk in writing (A-05) |
| Rollback planning | Written for every release (TPL-13); decision by Technical Lead [MCR: decision time limit] |

---

## Chapter 10 — Customer Support

| Topic | Rule | Reference |
|---|---|---|
| Intake | Phone, WhatsApp, email, in-app form [TBD: official contact details]; every contact logged centrally (the in-app form stores tickets only in the client's database) | SOP-13, TPL-17 |
| Classification and priority | SEV-1 Critical · SEV-2 High · SEV-3 Normal · SEV-4 Request | [POL-09](final-package/policies/POL-09-Customer-Support-Policy.md) |
| Response targets | **Not approved [MCR]** (MDR-05); none may be promised | POL-09 |
| Escalation | Support → Developer → Technical Lead → Managing Partner | SOP-13 |
| Incident handling | Suspected security issues → SOP-21 the same day | [SOP-21](final-package/sops/SOP-21-Security-Incident.md) |
| Resolution documentation | Root-cause category; knowledge-base entry where useful | SOP-13 |
| Customer feedback | Complaints via SOP-14; satisfaction survey method [MCR] | SOP-14 |

Support staff never ask for OTPs, PINs or passwords and never mark orders paid on a client's behalf.

---

## Chapter 11 — Finance and Administration

| Topic | Rule | Reference |
|---|---|---|
| Quotation controls | Numbered, registered, approved (A-02); costing sheet internal | SOP-04 |
| Invoice process | Against contract or acceptance; approved (A-09); GST format per CA [LGR] | SOP-16, TPL-20 |
| Payment tracking | Payments recorded by someone other than the invoice preparer; receivables ageing monthly | SOP-16 |
| Expense approvals | Managing Partner (A-13) [MCR thresholds] | MGT-04 |
| Refund process | Every client-fee refund approved by Managing Partner; diner refunds performed by the restaurant in its own gateway account; Zen OS has no automatic refund | [SOP-17](final-package/sops/SOP-17-Refund-Handling.md), [POL-10](final-package/policies/POL-10-Refund-Policy.md) |
| Discount approvals | Sales limit / Managing Partner / Designated Partners [MCR %] | POL-11 |
| Financial record keeping | Invoice register, contract register, refund log, receipts; retention [LGR] (MDR-16) | SOP-16 |
| GST and tax | Treatment, SAC codes, place of supply and record retention to be confirmed by a Chartered Accountant [LGR]; accounting system [MCR] (MDR-07) | — |

No financial values are recorded in this package.

---

## Chapter 12 — Human Resources and Contractors

| Topic | Rule | Reference |
|---|---|---|
| Recruitment | Approved by Designated Partners (A-16) | SOP-18 |
| Onboarding | Agreements (confidentiality, IP assignment) [LGR], checks, laptop security, access by role, induction | SOP-18, [TPL-23](final-package/templates/TPL-23-Employee-Onboarding-Checklist.md) |
| Responsibilities | Role descriptions (Chapter 3); RACI | MGT-01 |
| Attendance, working hours and leave | **Placeholder — no policy exists [MCR] [LGR]** (MDR-28). Note: Zen OS's attendance and leave modules are product features for restaurant clients, not eZentix Labs LLP policy | — |
| Performance review | Role KPIs, competencies and growth goals; cycle [MCR] | MGT-05 |
| Contractor engagement | Legal pack signed before any access; contractor-specific repository; no production access; milestone payments | [SOP-19](final-package/sops/SOP-19-Contractor-Management.md), [TPL-24](final-package/templates/TPL-24-Contractor-Onboarding-Checklist.md) |
| Confidentiality | Signed agreements; approved AI tools only [MCR] (MDR-29) | [POL-12](final-package/policies/POL-12-Employee-and-Contractor-Confidentiality.md) |
| IP assignment | Written assignment before work [LGR] | POL-13 |
| Offboarding | Access removed same day; secrets rotated; assets returned; confirmations | [TPL-25](final-package/templates/TPL-25-Exit-Checklist.md) |

Statutory registrations (PF, ESI, professional tax, Shops & Establishments, POSH) as applicable [LGR].

---

## Chapter 13 — Security and Data Protection

| Topic | Rule | Reference |
|---|---|---|
| Access control | Least privilege; named accounts; 2FA; access register; production access needs Technical Lead + Managing Partner | [POL-06](final-package/policies/POL-06-Access-Control-Policy.md), [SOP-20](final-package/sops/SOP-20-Access-Management.md) |
| Passwords and credentials | Password manager [MCR]; secrets only in server configuration; one printer key per PC | [POL-05](final-package/policies/POL-05-Password-and-Credential-Policy.md) |
| Secret handling | Never in code, documents, chat or release packages; exposed = compromised: rotate first | POL-05 |
| Customer data | Use only for the contracted service; synthetic data for demos/tests; client expected to be Data Fiduciary, eZentix Labs LLP processor [LGR] | [POL-03](final-package/policies/POL-03-Customer-Data-Policy.md) |
| Data retention | Periods not set [MCR] [LGR] (MDR-16) | POL-03 |
| Backup | Status unknown [NVE]; confirm and test restore | [POL-08](final-package/policies/POL-08-Backup-and-Recovery-Policy.md), [SOP-22](final-package/sops/SOP-22-Backup-and-Recovery.md) |
| Incident response | Preserve evidence; contain; assess with counsel; approved communications; verified closure | [POL-15](final-package/policies/POL-15-Incident-Response-Policy.md), SOP-21 |
| Repository security | Private, company-owned, no secrets or bundles, tagged releases | [POL-07](final-package/policies/POL-07-Repository-Management-Policy.md) |
| Third-party integrations | Sub-processor list; credentials server-side; account ownership recorded | ZEN-05 |
| Privacy and compliance review | Customer-app Terms/Privacy/Refund pages are unreviewed [LGR]; DPDP Act 2023 and other obligations by counsel [LGR] | POL-03 |

### 13.1 Security incident INC-2026-001 (summary)

The Zen OS repository was found **publicly visible** in the Phase 2 audit, with committed archives containing two printer-device keys and, in one archive, diner name/phone fields.

| Item | Status |
|---|---|
| Repository now private | **Independently verified** (2026-12-16) |
| Both printer keys revoked | **Management-reported; pending verification** |
| Archives removed from the code tree and history | **Pending** (one deleted locally, not committed; history decision MDR-11) |
| Third-party download of the material | **Cannot be excluded** (repository traffic shows clones by many unique cloners in the last 14 days; sources cannot be separated) |
| Related code weaknesses (order data to unauthenticated connections; unauthenticated test route) | **Open** |
| Legal assessment | **Pending [LGR]** |
| Incident closure | **Not closed** (MDR-26) |

Full detail (Restricted): [MGT-10](final-package/management/MGT-10-Incident-Status-Report-INC-2026-001.md).

---

## Chapter 14 — Management and Reporting

| Topic | Rule | Reference |
|---|---|---|
| Management review | Monthly, using the operational review checklist | [MGT-07](final-package/management/MGT-07-Operational-Review-Checklist.md) |
| KPI reporting | Measure for three months before setting targets | [MGT-05](final-package/management/MGT-05-KPI-Framework.md) |
| Operational review | Weekly project review; weekly management report | [TPL-22](final-package/templates/TPL-22-Weekly-Management-Report.md) |
| Risk review | Monthly; weekly for High risks while the incident is open | [MGT-06](final-package/management/MGT-06-Risk-Register.md) |
| Decision management | 30 decisions registered; none formally decided | [MGT-03](final-package/management/MGT-03-Management-Decision-Register.md) |
| Approval process | 17 approval types with approvers | [MGT-04](final-package/management/MGT-04-Approval-Authority-Matrix.md) |
| Continuous improvement | Post-incident reviews, closure reports, annual documentation review | [MGT-09](final-package/management/MGT-09-Annual-Documentation-Review-Checklist.md) |

---

## Chapter 15 — Document Control

| Topic | Rule |
|---|---|
| Ownership | Every document names an owner role; holders [MCR] |
| Approval | Draft → review → approval (A-15) recorded with [TPL-26](final-package/templates/TPL-26-Document-Approval-Form.md) |
| Version control | 0.x drafts; 1.0 first approval; minor wording +0.1; policy change → next major |
| Review schedule | At least annually; registers more often |
| Classification | Public · Internal · Confidential · Restricted |
| Storage | Confidential/Restricted documents must not be in public locations; this package currently sits untracked inside the product repository folder — move to a controlled repository [MCR] (MDR-30) |
| Archiving | Superseded versions to `archive/`; historical findings and decisions never deleted |
| Change history | Change log in each document's approval record |

Policy: [POL-14](final-package/policies/POL-14-Document-Control-Policy.md). Procedure: [SOP-24](final-package/sops/SOP-24-Documentation-Management.md).

### 15.1 Document ID scheme

| Prefix | Series |
|---|---|
| EZL-HBK, EZL-EXS, EZL-START, EZL-IDX | Handbook, executive summary, new-assistant guide, index |
| EZL-SOP-nn | SOPs |
| EZL-POL-nn | Policies |
| EZL-TPL-nnn | Final templates (Phase 1 templates kept their alphabetic IDs, e.g. EZL-TPL-CRD, in the archive) |
| EZL-MGT-nn | Management system |
| EZL-ZEN-nn | Zen OS product documentation |
| EZL-P2-nn | Phase 2 audit documents (historical) |
| EZL-BOD-nn | Phase 1 documents (archived) |

---

## Chapter 16 — Final Management Checklist

Tick only with recorded evidence.

### 16.1 Decisions approved

- [ ] MDR-01 Legal identity particulars verified [LGR]
- [ ] MDR-02 IP ownership confirmed [LGR]
- [ ] MDR-03 Team roster and role holders
- [ ] MDR-04 Pricing and discounts
- [ ] MDR-05 Support tiers and hours
- [ ] MDR-11 Git-history remediation
- [ ] MDR-12 Backup and recovery policy
- [ ] MDR-22 Adoption of this package
- [ ] MDR-23 Repository visibility — formal record (action already verified)
- [ ] MDR-26 Incident closure
- [ ] Remaining decisions in MGT-03

### 16.2 Policies approved

- [ ] All 15 policies in [`final-package/policies/`](final-package/policies/README.md)

### 16.3 Legal reviews completed

- [ ] Registration and IP (L-1, L-2)
- [ ] Incident personal-data assessment (L-3)
- [ ] Client agreement, SLA, data-processing terms (L-4)
- [ ] Customer-app policy pages (L-5)
- [ ] Licence notice (L-6)
- [ ] Retention periods (L-7)
- [ ] GST invoicing (L-8)
- [ ] Contractor agreements (L-9)
- [ ] Payments regulatory position (L-10)
- [ ] Employment documentation and statutory registrations (L-11)

### 16.4 Security actions verified

- [ ] Old printer keys verified rejected; new keys installed
- [ ] Archives removed from tree; history decision executed
- [ ] Legacy socket emits and test route removed
- [ ] Access review completed
- [ ] Verified backup and restore test

### 16.5 Roles assigned

- [ ] Every role in MGT-01 has a holder or interim holder recorded
- [ ] Incident Lead and security owner named
- [ ] Break-glass holder named

### 16.6 Processes operational

- [ ] Central support log in use
- [ ] CRD, quotation register and change-request log in use
- [ ] Release tagging and release log in use
- [ ] Monthly management review held with KPI dashboard

### 16.7 Remaining risks

- [ ] Each High risk in MGT-06 addressed or formally accepted by the Managing Partner
