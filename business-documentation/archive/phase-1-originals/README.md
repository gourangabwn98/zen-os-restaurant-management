# eZentix Labs LLP — Business Requirements & Operations Documentation Pack

| Field | Value |
|---|---|
| Pack ID | EZL-BOD |
| Version | 0.1 (Draft for management review) |
| Prepared | 2026-12-16 |
| Prepared from | Read-only inspection of the `Restaurant-Management-System` repository (branch `from-android-print`), its existing `docs/`, `discovery/` and audit material, and one related workspace file outside the repo (`D:\Adds_cafe\business-docs\POS-Service-Legal-Mapping.md`) |
| Pack owner | Managing / Designated Partner **[MCR]** |
| Status | **Not yet adopted.** No policy in this pack is in force until a Designated Partner approves it (see §5) |

## 1. Purpose

This pack gives eZentix Labs LLP a single, consistent set of business process, role, policy, SOP and template documents for running an IT software development and SaaS business. It is grounded in what the repository actually shows about how the company builds, delivers and supports its software today, and it marks clearly what is still unknown.

## 2. How to read this pack

### 2.1 Evidence labels

Every factual statement about the company's current state carries one of these labels, either inline or in a table column:

| Label | Meaning |
|---|---|
| **Implemented** | Verified in the repository: code, configuration, tests or a committed document |
| **Partially Implemented** | Exists in a limited or informal form |
| **Not Implemented** | No evidence anywhere in the repository |
| **Not Verifiable** | Would sit outside the repository (hosting dashboards, email, bank, HR files), so it cannot be confirmed from code |
| **[MCR] Management Confirmation Required** | A business fact or decision that only management can supply. The pack never invents it |

> **Software capability is not company policy.** The Zen OS product contains, for example, an employee attendance module, but that module serves *restaurant clients*. It is not evidence that eZentix Labs tracks its own staff attendance. This pack keeps the two apart throughout.

### 2.2 Reference PDF

The prompt names `business-requirements/Starter_Business_Documentation_Pack.pdf` as the structural reference. **The file was not present** in the repository or the surrounding workspace when this pack was prepared. The eight core documents therefore follow the structure set out in the commissioning brief itself. Once the PDF is available, compare it against Documents 01–08 and record any structural differences in [gap-analysis/EXISTING-VS-REQUIRED.md](gap-analysis/EXISTING-VS-REQUIRED.md). **[MCR]**

### 2.3 Legal content

Every clause in this pack touching contracts, IP, data protection, tax, employment or payments is a **business blueprint for a qualified professional to review**. None of it is legal advice. Such clauses are tagged **⚖ Legal review required**.

## 3. Document index

### 3.1 Foundation

| # | Document | Purpose |
|---|---|---|
| 00 | [Company Overview](00-Company-Overview.md) | Who eZentix Labs is, its products and service lines, and the evidence base |

### 3.2 Eight core documents

| # | Document | Owner (role) |
|---|---|---|
| 01 | [Business Process Flowchart](01-Business-Process-Flow.md) | Managing Partner |
| 02 | [Roles & Responsibilities (incl. RACI)](02-Roles-and-Responsibilities.md) | Managing Partner |
| 03 | [Departmental Do's & Don'ts](03-Departmental-Policies.md) | Managing Partner |
| 04 | [Customer Requirement Document](04-Customer-Requirement-Document.md) | Business Analyst |
| 05 | [Pricing & Quotation Policy](05-Pricing-and-Quotation-Policy.md) | Managing Partner + Finance |
| 06 | [Project Implementation Document](06-Project-Implementation-Document.md) | CTO / Project Manager |
| 07 | [Communication & Reporting Policy](07-Communication-and-Reporting-Policy.md) | Project Manager |
| 08 | [Customer Agreement & Handover Checklist](08-Customer-Agreement-and-Handover.md) | Managing Partner + CTO |

### 3.3 Additional documents

| # | Document | Covers brief items |
|---|---|---|
| 09 | [Organization Structure](09-Organization-Structure.md) | 1. Company Organization Structure |
| 10 | [Employee Management SOP](10-Employee-Management-SOP.md) | 2. Onboarding SOP, 3. Offboarding SOP |
| 11 | [Developer SOP](11-Developer-SOP.md) | 5. Developer SOP |
| 12 | [QA SOP](12-QA-SOP.md) | 6. QA SOP |
| 13 | [Sales & Marketing SOP](13-Sales-and-Marketing-SOP.md) | 7. Sales SOP, 8. Marketing SOP, 13. Client Communication Templates |
| 14 | [Customer Support SOP](14-Customer-Support-SOP.md) | 9. Customer Support SOP |
| 15 | [Security & Deployment Policy](15-Security-and-Deployment-Policy.md) | 10. GitHub & Code Security, 11. Production Deployment, 12. Information Security |
| 16 | [Performance & KPI Framework](16-Performance-and-KPI-Framework.md) | 4. Performance Evaluation, 14. Status Reporting Templates (summary), 15. Monthly KPI Dashboard Spec |

### 3.4 Gap analysis

| Document | Purpose |
|---|---|
| [EXISTING-VS-REQUIRED.md](gap-analysis/EXISTING-VS-REQUIRED.md) | Area-by-area gap table with status, priority and recommendation |
| [IMPROVEMENT-ROADMAP.md](gap-analysis/IMPROVEMENT-ROADMAP.md) | Phased plan to close the gaps |

### 3.5 Templates

| Template | Used by |
|---|---|
| [CLIENT-REQUIREMENT-TEMPLATE.md](templates/CLIENT-REQUIREMENT-TEMPLATE.md) | BA, Sales (Document 04) |
| [QUOTATION-TEMPLATE.md](templates/QUOTATION-TEMPLATE.md) | Sales, Finance (Document 05) |
| [PROJECT-TRACKER-TEMPLATE.md](templates/PROJECT-TRACKER-TEMPLATE.md) | Project Manager (Document 06) |
| [DAILY-REPORT-TEMPLATE.md](templates/DAILY-REPORT-TEMPLATE.md) | All employees (Document 07) |
| [MEETING-MINUTES-TEMPLATE.md](templates/MEETING-MINUTES-TEMPLATE.md) | Meeting owners (Document 07) |
| [HANDOVER-CHECKLIST.md](templates/HANDOVER-CHECKLIST.md) | PM, CTO (Document 08) |

### 3.6 Diagrams (Mermaid source)

| Diagram | Shown in |
|---|---|
| [BUSINESS-WORKFLOW.mmd](diagrams/BUSINESS-WORKFLOW.mmd) | Document 01 |
| [ORGANIZATION-CHART.mmd](diagrams/ORGANIZATION-CHART.mmd) | Document 09 |
| [CLIENT-ONBOARDING.mmd](diagrams/CLIENT-ONBOARDING.mmd) | Documents 01, 13 |

## 4. Relationship to existing repository documentation

This pack **does not replace** the technical documentation already in the repository. It links to it as evidence and as the technical source of truth:

| Existing material | Role relative to this pack |
|---|---|
| `CLAUDE.md` | Engineering rules (architecture, enums, payment, printing). Developer SOP (11) defers to it |
| `docs/system-design/` | Architecture source of truth. Referenced by 00, 06 and 15 |
| `docs/developer-collaboration-audit/` | Contractor access, IP and risk material. Referenced by 10, 11 and 15 |
| `docs/phonepe-integration/` | Example of a client-facing third-party onboarding checklist. Referenced by 08 |
| `docs/HOTEL_KHOAI_CHANGE_ROUND.md` | The only recorded client change round. Evidence for 04, 06 and 07 |
| `discovery/` | Product discovery questionnaire and gap tracker. Evidence for 04 and the gap analysis |
| `SECURITY_AUDIT.md` | Security findings. Referenced by 15 |
| `D:\Adds_cafe\business-docs\POS-Service-Legal-Mapping.md` (outside repo) | Draft v0.1 commercial/legal mapping with **placeholder** prices. Referenced by 05 and 08, never as approved pricing |

## 5. Adoption and change control

1. Management reviews each document and resolves its **[MCR]** items. The consolidated list is in [gap-analysis/EXISTING-VS-REQUIRED.md §4](gap-analysis/EXISTING-VS-REQUIRED.md#4-management-decisions-required).
2. Items tagged **⚖ Legal review required** go to a qualified Indian legal professional (and a Chartered Accountant for tax/GST items) before use with clients or staff.
3. A Designated Partner signs the approval block below. The document's status then changes from *Draft* to *Approved v1.0*.
4. Any later change raises the version number (minor wording: 1.x; policy change: 2.0) and is logged in the table below.
5. Every approved document is reviewed at least **once every 12 months**, or sooner if the business model, team size or law changes.

### 5.1 Approval record

| Document | Version | Approved by (Designated Partner) | Date | Signature |
|---|---|---|---|---|
| All (pack) | 0.1 | **[MCR]** | | |

### 5.2 Change log

| Version | Date | Change | Author |
|---|---|---|---|
| 0.1 | 2026-12-16 | Initial evidence-based draft | Prepared via repository analysis |
