# 01 — Business Process Flowchart

| Field | Value |
|---|---|
| Document ID | EZL-BOD-01 |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Approver | Designated Partners |
| Related | [02 Roles](02-Roles-and-Responsibilities.md) · [04 Requirements](04-Customer-Requirement-Document.md) · [05 Pricing](05-Pricing-and-Quotation-Policy.md) · [06 Implementation](06-Project-Implementation-Document.md) · [08 Agreement & Handover](08-Customer-Agreement-and-Handover.md) |

## 1. Purpose and scope

This document defines the end-to-end business process of eZentix Labs, from first contact with a prospect to long-term support. It covers both of the company's engagement types:

| Track | Description | Typical example |
|---|---|---|
| **P — Product (Zen OS)** | Selling, configuring and supporting the existing restaurant platform for a new outlet | A restaurant buys Zen OS with QR ordering, KOT printing and PhonePe |
| **C — Custom project** | Building new software, or substantial new modules, to a client's requirements | A client-specific change round (as in `docs/HOTEL_KHOAI_CHANGE_ROUND.md`) or a new build |

Both tracks share the same stages. Where they differ, the stage tables below say so.

## 2. End-to-end flowchart

Source: [diagrams/BUSINESS-WORKFLOW.mmd](diagrams/BUSINESS-WORKFLOW.mmd)

```mermaid
flowchart TD
    A["1. Lead generation"] --> B["2. Marketing nurture"]
    B --> C["3. Pre-sales qualification"]
    C --> D{"Qualified lead?"}
    D -- "No" --> B
    D -- "Yes" --> E["4. Requirement collection"]
    E --> F["5. Technical feasibility"]
    F --> G{"Feasible within product or budget?"}
    G -- "No" --> G1["Decline or propose alternative"]
    G1 --> B
    G -- "Yes" --> H["6. Solution proposal"]
    H --> I["7. Pricing and quotation"]
    I --> J{"Discount beyond limit?"}
    J -- "Yes" --> J1["Partner approval"]
    J1 --> K
    J -- "No" --> K{"Client accepts?"}
    K -- "Revise" --> H
    K -- "Lost" --> K1["Record loss reason"]
    K -- "Yes" --> L["8. Agreement and advance payment"]
    L --> M["9. Project assignment and kickoff"]
    M --> N["10. Development and configuration"]
    N --> O["11. QA and testing"]
    O --> P{"Tests and acceptance criteria pass?"}
    P -- "No" --> N
    P -- "Yes" --> Q["12. Customer demonstration and UAT"]
    Q --> R{"Client sign-off?"}
    R -- "Changes requested" --> R1{"In agreed scope?"}
    R1 -- "Yes" --> N
    R1 -- "No" --> R2["Change request and re-quote"]
    R2 --> I
    R -- "Accepted" --> S["13. Production deployment and go-live"]
    S --> T["14. Final payment and handover"]
    T --> U["15. Support and maintenance"]
    U --> V{"New need or renewal?"}
    V -- "Enhancement" --> E
    V -- "Renewal" --> I
```

## 3. Stage definitions

Each stage has an owner (accountable), entry and exit criteria, and a record that proves it happened. "Status today" reflects repository evidence (see [README §2.1](README.md#21-evidence-labels)).

| # | Stage | Owner | Entry criteria | Key activities | Exit criteria / record | Status today |
|---|---|---|---|---|---|---|
| 1 | Lead generation | Marketing / BD | — | Website enquiries, referrals, local restaurant outreach, partner referrals (e.g. hardware vendors), events | Lead logged in the lead register with source | Not Verifiable **[MCR]** |
| 2 | Marketing nurture | Marketing | Lead logged | Product demo video, case study, WhatsApp/email follow-up | Lead requests a call or demo | Not Verifiable |
| 3 | Pre-sales qualification | Sales / BD | Contact made | Qualify on need, outlet count, budget, timeline, decision-maker (see Document 13 §3.2) | Lead marked Qualified / Not qualified with reason | Not Verifiable |
| 4 | Requirement collection | Business Analyst (Sales for Track P) | Qualified | Discovery meeting; fill [Client Requirement Template](templates/CLIENT-REQUIREMENT-TEMPLATE.md); site survey for hardware (Track P) | Requirement document v1 shared with client | Partially Implemented (`discovery/` questionnaire; change tracker for Client A) |
| 5 | Technical feasibility | CTO | Requirement document v1 | Map each requirement to Zen OS capability (Shipped / Partial / Roadmap); identify architecture limits (single outlet per deployment, cloud dependency, Windows print host); estimate effort | Feasibility note with a fit/gap list | Partially Implemented (feature status matrix exists in the draft legal mapping and `docs/system-design/25-…`) |
| 6 | Solution proposal | BA + CTO | Feasible | Scope, deliverables, exclusions, assumptions, hardware list, plan | Proposal document | Not Implemented |
| 7 | Pricing & quotation | Sales + Finance | Proposal ready | Estimate per Document 05; margin check; discount approval | Quotation issued from [template](templates/QUOTATION-TEMPLATE.md), numbered and logged | Not Implemented (draft price model only) |
| 8 | Agreement & advance | Managing Partner | Quote accepted in writing | Agreement, DPA, SLA schedule; advance invoice | Signed agreement + advance received | Not Implemented ⚖ |
| 9 | Assignment & kickoff | Project Manager | Advance received | Assign team, create tracker, kickoff meeting, collect client assets and third-party accounts | Kickoff minutes; project tracker live | Not Verifiable |
| 10 | Development / configuration | Developers | Kickoff done | Track P: create deployment, configure profile, menu, tables, employees, printers. Track C: build per Document 06 | Feature complete on a branch / staging | Implemented (engineering practice evidenced) |
| 11 | QA & testing | QA (or CTO while QA is unstaffed) | Feature complete | Automated tests, builds, functional test cases, regression | QA report; no open blocker defects | Partially Implemented |
| 12 | Demo & UAT | PM + BA | QA passed | Client demo on staging; UAT test cases signed | Signed UAT acceptance | Partially Implemented (PhonePe UAT checklist exists) |
| 13 | Deployment & go-live | CTO | UAT signed | Production deployment per Document 15; on-site print setup; staff training | Go-live checklist complete | Partially Implemented (no CI/checklist) |
| 14 | Final payment & handover | Finance + PM | Go-live stable | Final invoice; handover per Document 08 | Payment received; handover checklist signed | Not Implemented |
| 15 | Support & maintenance | Support lead | Handover signed | Tickets, incidents, updates, renewals, AMC | Monthly support report; renewal tracked | Partially Implemented (in-app ticket form only) |

## 4. Track-specific variations

### 4.1 Track P — Zen OS product onboarding

Source: [diagrams/CLIENT-ONBOARDING.mmd](diagrams/CLIENT-ONBOARDING.mmd)

```mermaid
flowchart LR
    A["Agreement signed and advance paid"] --> B["Collect client data: legal name, GSTIN, logo, menu, tables, staff list"]
    B --> C["Provision deployment: database, backend, frontends, domain"]
    C --> D["Configure admin profile: GST, service charge, payment mode, UPI"]
    D --> E["Load menu and tables, generate QR codes"]
    E --> F["Create employee accounts"]
    F --> G{"Online payments wanted?"}
    G -- "Yes" --> G1["Client applies for PhonePe PG and completes KYC"]
    G1 --> G2["UAT with sandbox credentials, then production keys"]
    G2 --> H
    G -- "No" --> H["Install print service on client PC and register printer key"]
    H --> I["Staff training and dry run"]
    I --> J["Go-live with on-site or remote support"]
    J --> K["Hypercare period, then handover to support"]
```

Evidence for these steps: README "Setup order", `docs/phonepe-integration/CLIENT_ACTION_CHECKLIST.md`, `print-service/README.md`, Client A change round owner actions (`migrate-khoai.js`, QR reprint).

**Product-specific checks before quoting (Track P):**

- One deployment per outlet. Multi-outlet clients need multiple deployments, and there is no consolidated dashboard.
- The client needs a Windows PC that stays on at the outlet for the print service.
- Cloud mode needs internet. The Offline Edition is only partially built, so it must not be sold as available. **[MCR]**
- Only features marked Shipped may be promised (draft legal mapping, §1).

### 4.2 Track C — Custom project

Follows all 15 stages in full, including a formal proposal, milestone billing (Document 05 §8), and the full implementation lifecycle in Document 06.

## 5. Process controls

| Control | Rule |
|---|---|
| No work before agreement | No development, account creation or data collection starts until the agreement is signed and the advance is received. Exception: pre-sales demo on a demo deployment with synthetic data |
| No promise of unbuilt features | Sales may only commit to features the CTO has confirmed as Shipped |
| Single source of truth | Each lead, quote, project and ticket has one ID and one record. Tools: **[MCR]** |
| Scope changes | Any change after sign-off goes through change control (Document 06 §13) |
| Approvals | Approval thresholds follow the RACI in Document 02 §5 and the discount matrix in Document 05 §7 |
| Client data | Client data is used only for that client's project and never copied into shared or contractor repositories |

## 6. Process KPIs

Defined in [16 — Performance & KPI Framework](16-Performance-and-KPI-Framework.md): lead-to-qualified rate, proposal win rate, quote turnaround, on-time delivery, UAT first-pass rate, days to collect, support response time, and renewal rate.
