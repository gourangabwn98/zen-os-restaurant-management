# 06 — Company Operating Model

| Field | Value |
|---|---|
| Document ID | EZL-P2-06 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Reviewer | Technical Lead; Project Manager |
| Approver | Designated Partners |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | 6 months after approval |
| Classification | Internal |
| Status | Draft |

## 1. Purpose and basis

This model describes how eZentix Labs LLP should run its business around its product, Zen OS. It is built from what the repository shows about the product and the existing way of working, and uses **roles, not names**. Role staffing is shown in [07 — RACI §2](07-raci-responsibility-matrix.md#2-role-staffing-status). Most roles are not confirmed as staffed **[MCR]**.

**Product facts that shape the model (verified in the repository):**

- One backend and one database per restaurant outlet; multi-outlet clients need separate deployments (`CLAUDE.md` rule 1).
- The backend is authoritative for price, order status, payment status, role and stock (`CLAUDE.md` rule 2).
- Printing needs an on-premises Windows print service at each outlet (`print-service/`).
- Online payments go to the restaurant's own payment-provider account. eZentix Labs LLP does not hold diner funds (`services/paymentService.js`; regulatory position **[LGR]**).
- No automatic refunds; no CI; no staging; support tickets stay inside each client's database (gap register).

**Approval references** (A-xx) point to the workflows in [08 — Approval & Document Control §3](08-approval-and-document-control.md#3-approval-workflows).

## 2. Value chain

```mermaid
flowchart LR
    PM1["Product management"] --> S["Sales and lead management"]
    S --> R["Requirement collection"]
    R --> Q["Quotation and approval"]
    Q --> O["Client onboarding"]
    O --> D["Development and change requests"]
    D --> QA["QA and release approval"]
    QA --> DEP["Deployment"]
    DEP --> SUP["Customer support"]
    SUP --> B["Billing and collections"]
    B --> OFF["Client offboarding"]
    SUP --> D
    DOC["Documentation ownership"] -.-> D
    SEC["Security responsibilities"] -.-> DEP
```

Dotted lines mark cross-cutting processes that apply throughout.

## 3. Processes

### 3.1 Product management

| Element | Definition |
|---|---|
| Process owner | Product Owner (unstaffed; interim: Managing Partner with Technical Lead) **[MCR]** |
| Supporting roles | Technical Lead, Customer Support, Sales & BD |
| Inputs | Client requests and tickets; change-request log; security and gap registers; market feedback |
| Activities | Maintain one product backlog; classify items as defect / security / client-funded change / roadmap; maintain the feature-status list (Shipped / Partial / Planned) used by sales; quarterly roadmap review |
| Outputs | Prioritised backlog; approved roadmap; feature-status list |
| Approval requirements | Roadmap approved by the Managing Partner; architecture decisions by the Technical Lead |
| Records | Backlog; roadmap versions; feature-status list with dates |
| Escalation path | Product Owner → Managing Partner |
| KPIs | Roadmap items delivered vs planned; age of open client requests; share of effort on defects vs features |

### 3.2 Sales and lead management

| Element | Definition |
|---|---|
| Process owner | Sales & Business Development (unstaffed; interim: Managing Partner) **[MCR]** |
| Supporting roles | Product Owner (feature confirmation), Technical Lead (feasibility) |
| Inputs | Enquiries (website, referrals, outreach); approved price list (MDR-04); feature-status list |
| Activities | Log each lead with source and consent; qualify (need, outlets, decision-maker, budget, internet/PC prerequisites); demo on a demo environment with synthetic data only; disclose product constraints |
| Outputs | Qualified leads; demo notes; hand-off to requirement collection |
| Approval requirements | None to qualify; any claim beyond the feature-status list needs Product Owner confirmation |
| Records | Lead register / CRM (MDR-06); demo log |
| Escalation path | Sales & BD → Managing Partner |
| KPIs | Leads by source; lead-to-qualified rate; win rate; time to first response |

### 3.3 Customer requirement collection

| Element | Definition |
|---|---|
| Process owner | Project Manager (BA function) |
| Supporting roles | Technical Lead, client decision-maker, Sales & BD |
| Inputs | Qualified lead; CRD template (Phase 1 `templates/CLIENT-REQUIREMENT-TEMPLATE.md`) |
| Activities | Discovery meeting; requirement IDs (`AREA-NN`); acceptance criteria; fit/gap against Zen OS; non-functional requirements; dependencies and client-owned accounts |
| Outputs | Customer Requirement Document (CRD) v1.0 |
| Approval requirements | A-01 (Technical Lead feasibility; client signature) |
| Records | CRD versions; discovery minutes |
| Escalation path | Project Manager → Technical Lead (feasibility) / Managing Partner (scope) |
| KPIs | CRD baseline time; requirement-related defects; UAT first-pass rate |

### 3.4 Quotation and approval

| Element | Definition |
|---|---|
| Process owner | Sales & Business Development |
| Supporting roles | Technical Lead (estimate), Finance & Administration (costing), Managing Partner (approval) |
| Inputs | CRD v1.0; approved price list and rate card (MDR-04) |
| Activities | Effort estimate; cost and margin build-up; discount check; quotation from template; register entry |
| Outputs | Numbered quotation; signed acceptance or a recorded loss reason |
| Approval requirements | A-02 (quotation); A-10 (discounts) |
| Records | Quotation register; internal costing sheet; approvals |
| Escalation path | Sales & BD → Managing Partner → Designated Partners (below margin floor) |
| KPIs | Quote turnaround; win rate; average discount; margin at quote vs at closure |

### 3.5 Client onboarding

| Element | Definition |
|---|---|
| Process owner | Project Manager |
| Supporting roles | Technical Lead, Customer Support, Finance & Administration |
| Inputs | Signed agreement **[LGR]**; advance payment; CRD; client data (profile, menu, tables, staff, printers) |
| Activities | Verify the client entity; record account ownership (hosting, domain, payment provider in the client's name); provision the deployment; configure the restaurant profile; load menu and tables; generate QR codes; create staff accounts; install the print service with a new device key; training; go-live; hypercare **[MCR duration]** |
| Outputs | Live deployment; onboarding checklist; handover checklist (Phase 1 `templates/HANDOVER-CHECKLIST.md`) |
| Approval requirements | Go-live authorised by the Technical Lead after UAT (A-07); handover signed (A-08) |
| Records | Onboarding checklist; key register (names only); account register; training attendance |
| Escalation path | Project Manager → Technical Lead / Managing Partner |
| KPIs | Days from signature to go-live; onboarding defects; client satisfaction at go-live |

### 3.6 Development and change requests

| Element | Definition |
|---|---|
| Process owner | Technical Lead |
| Supporting roles | Developer, Project Manager, Product Owner |
| Inputs | Approved CRD items or change requests; defects; security items |
| Activities | Feature branch; implementation per `CLAUDE.md` rules; tests; pull request and review. Change requests are logged, estimated and priced, and approved by the client before work starts |
| Outputs | Reviewed, merged code; updated change-request log |
| Approval requirements | A-03 (scope change); A-04 (development completion) |
| Records | Pull requests; change-request log; decision log |
| Escalation path | Developer → Technical Lead → Managing Partner (scope or commercial) |
| KPIs | Effort variance; change requests approved before work (target 100%); review turnaround |

### 3.7 QA and release approval

| Element | Definition |
|---|---|
| Process owner | QA Engineer (unstaffed; interim: a reviewer other than the author, plus the Technical Lead) **[MCR]** |
| Supporting roles | Developer, Project Manager, client (UAT) |
| Inputs | Merged changes on staging (once it exists); test cases; acceptance criteria |
| Activities | Automated gate (backend tests, print-service tests, frontend builds, admin lint and i18n); functional and regression tests (including kitchen privacy and payment flows); defect logging; UAT with the client |
| Outputs | QA report; UAT sign-off |
| Approval requirements | A-05 (QA sign-off); A-07 (client acceptance) |
| Records | QA reports; defect log; UAT sign-offs |
| Escalation path | QA → Technical Lead (risk acceptance) → Managing Partner |
| KPIs | Escaped defects; UAT first-pass rate; automated gate pass rate |

### 3.8 Deployment

| Element | Definition |
|---|---|
| Process owner | Technical Lead |
| Supporting roles | Developer, Customer Support (client notice) |
| Inputs | QA sign-off; release notes; backup confirmation |
| Activities | Confirm backup; tag the release; deploy the backend, then the frontends; run migrations as a dry run first; verify per the approved smoke-test method (MDR-24); notify the client; release on-premises packages free of `.env` and `data/` |
| Outputs | Tagged release; release-log entry; client release notes |
| Approval requirements | A-06 (production release) |
| Records | Release log (tag, commit, date, deployer, result, rollback) |
| Escalation path | Technical Lead → Managing Partner (client-impacting failure) |
| KPIs | Releases per month; failed or rolled-back releases; time to restore |

### 3.9 Customer support

| Element | Definition |
|---|---|
| Process owner | Customer Support (unstaffed; interim: Technical Lead) **[MCR]** |
| Supporting roles | Developer, Technical Lead, Project Manager |
| Inputs | Contacts via phone, WhatsApp, email and the in-app form (stored in the client database) |
| Activities | Log every contact centrally (interim shared log until MDR-06); verify the caller; set severity SEV-1 to SEV-4; first-line runbook; escalate; confirm with the client; close with a root-cause category. Security reports go to the incident lead the same day |
| Outputs | Resolved tickets; knowledge-base entries; monthly support report |
| Approval requirements | Any production data or configuration change needs a ticket and Technical Lead authorisation |
| Records | Ticket log; incident records (checklist 04) |
| Escalation path | Support → Developer → Technical Lead → Managing Partner (SEV-1/client complaint) |
| KPIs | Response and resolution against targets (once MDR-05 sets them); repeat issues; CSAT |

### 3.10 Billing and collections

| Element | Definition |
|---|---|
| Process owner | Finance & Administration (interim: Managing Partner) **[MCR]** |
| Supporting roles | Project Manager (milestone confirmation), Sales & BD |
| Inputs | Signed agreement; milestone acceptance; subscription register |
| Activities | Raise GST invoices against contracts and milestones **[LGR: CA to confirm GST]**; record payments; follow up overdue invoices; handle client refunds and credits per A-10 |
| Outputs | Invoices; receipts; receivables ageing |
| Approval requirements | A-09 (invoice approval); A-10 (refunds and discounts) |
| Records | Invoice register; contract and renewal register; refund log |
| Escalation path | Finance → Managing Partner → Designated Partners (write-off or suspension) |
| KPIs | Days sales outstanding; overdue > 60 days; invoices raised on time |

### 3.11 Documentation ownership

| Element | Definition |
|---|---|
| Process owner | Managing Partner (document-control owner) |
| Supporting roles | Each document's owner (see Doc 08 §6) |
| Inputs | Approved decisions; audit findings; process changes |
| Activities | Maintain the document register; version and approve documents; annual review; keep `CLAUDE.md` (engineering rules) and business documents aligned |
| Outputs | Approved, versioned documents |
| Approval requirements | Per Doc 08 §5 |
| Records | Document register; change logs; approval records |
| Escalation path | Document owner → Managing Partner |
| KPIs | Documents past review date; open audit findings |

### 3.12 Security responsibilities

| Element | Definition |
|---|---|
| Process owner | Technical Lead (security owner **[MCR]**) |
| Supporting roles | Developer, Customer Support, Managing Partner (decisions, communications) |
| Inputs | Gap register (security items); incident reports; dependency audits; access register |
| Activities | Access management and quarterly review **[MCR cadence]**; secret handling; monthly findings review; dependency audit; incident response (checklist 04); release packages free of credentials |
| Outputs | Security status report for the management review; closed findings |
| Approval requirements | A-11 (security incidents); production access grants by the Technical Lead and Managing Partner |
| Records | Access register; key register (names only); incident records; findings tracker |
| Escalation path | Technical Lead → Managing Partner immediately for SEV-1/SEV-2 |
| KPIs | Open Critical/High findings; days to rotate exposed credentials; access-review completion |

### 3.13 Client offboarding

| Element | Definition |
|---|---|
| Process owner | Project Manager |
| Supporting roles | Technical Lead, Finance & Administration, Managing Partner |
| Inputs | Termination notice or contract end; agreement terms **[LGR]**; retention policy (MDR-16) |
| Activities | Confirm the exit date and outstanding invoices; agree the data-export scope; export data (manual procedure until a tool exists); revoke printer-device keys and eZentix support accounts; transfer or close client-owned accounts; schedule deletion per the retention policy, keeping statutory records; confirm in writing |
| Outputs | Offboarding checklist; export confirmation; deletion confirmation |
| Approval requirements | Exit plan approved by the Managing Partner; deletion executed only after written confirmation of the export and the retention check **[LGR]** |
| Records | Offboarding checklist; export and deletion confirmations |
| Escalation path | Project Manager → Managing Partner |
| KPIs | Exit actions completed on time; access removed within **[MCR]** days of exit |

## 4. Interim operating arrangement

Until roles are staffed (MDR-03), one person may hold several roles. When that happens:

1. That person carries every responsibility of each role they hold.
2. **Segregation still applies:** the author of a change does not approve it alone; the person raising an invoice does not record its payment. Where a second person is unavailable, the Managing Partner provides the second approval, or the action is recorded as an accepted exception.
3. The Managing Partner reviews accepted exceptions monthly.
