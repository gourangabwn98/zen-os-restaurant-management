# 02 — Roles & Responsibilities

| Field | Value |
|---|---|
| Document ID | EZL-BOD-02 |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Approver | Designated Partners |
| Related | [01 Process](01-Business-Process-Flow.md) · [09 Organization Structure](09-Organization-Structure.md) · [16 Performance](16-Performance-and-KPI-Framework.md) |

## 1. Purpose

This document defines what each role at eZentix Labs is responsible for, who approves what, and how responsibilities are covered while the team is small. It does **not** assume a role is staffed just because it is listed.

## 2. Actual vs recommended positions

### 2.1 What the evidence shows

| Position | Evidence | Status |
|---|---|---|
| **Founder / technical owner** (one person acting as CTO, lead developer, QA, DevOps and client technical contact) | ≈98% of 174 commits come from one primary contributor account; audits call this person "Owner"; the contractor plan makes the owner the sole integrator and reviewer | **Implemented (de facto)**. Title **[MCR]** |
| Designated Partners of the LLP | Implied by the legal form | **[MCR]** Names and count |
| External developers (Dev A — Offline/Sync, Dev B — Android printing, Dev C — Payments) | `docs/developer-collaboration-audit/TASK_DISTRIBUTION_PLAN.md`, `DEVELOPER_ACCESS_MATRIX.md` | **Planned**, not evidenced as engaged |
| Sales, marketing, BA, PM, QA, design, finance, support staff | No evidence in repository | **Not Verifiable [MCR]** |

### 2.2 Position register

Management completes this table. A role marked "Covered by" is performed by someone whose primary role is different.

| Role | Staffed? | Held by / covered by | Employment type | Start date |
|---|---|---|---|---|
| Managing Partner / CEO | **[MCR]** | | Partner | |
| CTO | **[MCR]** (de facto: technical owner) | | | |
| Project Manager | **[MCR]** | Recommended cover: Managing Partner or CTO | | |
| Business Development | **[MCR]** | | | |
| Sales | **[MCR]** | | | |
| Marketing | **[MCR]** | | | |
| Business Analyst | **[MCR]** | Recommended cover: PM | | |
| Developers | **[MCR]** (de facto: technical owner) | | | |
| UI/UX Designer | **[MCR]** | | | |
| QA Engineer | **[MCR]** | Recommended cover: a developer who did not write the change, plus automated tests | | |
| Finance & Administration | **[MCR]** | Recommended: external Chartered Accountant + Partner | | |
| Customer Support | **[MCR]** | | | |

### 2.3 Recommended future positions (by priority)

| Priority | Position | Trigger to hire | Rationale |
|---|---|---|---|
| 1 | Support / implementation executive | More than one live client outlet, or more than 2 hours a day spent on support | Frees the technical owner from first-line calls; handles on-site setup and training |
| 2 | Second full-stack developer | Committed roadmap beyond one person's capacity | Reduces key-person risk (bus factor 1) |
| 3 | Sales / BD executive | Product and pricing approved for market | Pipeline generation |
| 4 | QA engineer (part-time or shared) | Two or more active development streams | Independent verification |
| 5 | Project manager | Three or more concurrent client projects | Delivery coordination |
| 6 | UI/UX designer (contract) | New product or major redesign | Design system already exists in code; on-demand is sufficient |

## 3. Role definitions

Each role lists purpose, key responsibilities, decision authority and what it must not do.

### 3.1 Management (Designated Partners)

- **Purpose:** legal and financial accountability for the LLP.
- **Responsibilities:** company strategy, annual budget, statutory compliance (ROC filings, GST, TDS, income tax) with the CA; approving policies in this pack; approving contracts, hires and high-value spend; final escalation point.
- **Authority:** sign agreements; approve discounts and expenses above the thresholds in Document 05; hire and terminate.
- **Must not:** bypass the change-control, deployment or security policies they approved.

### 3.2 CEO / Managing Partner

- **Purpose:** runs the business day to day.
- **Responsibilities:** revenue targets; pipeline reviews; key client relationships; pricing approval; monthly management review (Document 07); resource allocation across projects.
- **Authority:** approve quotations within the limits in Document 05 §7; approve project start; resolve escalations at Level 3.

### 3.3 CTO

- **Purpose:** owns technology, architecture, security and delivery quality.
- **Responsibilities:** technical feasibility and estimates; architecture decisions (single-tenant design, payment verification rules, print idempotency, offline scope); code review approval for core modules; production deployment approval; security policy (Document 15); access management for GitHub, hosting, databases and third-party consoles; contractor technical oversight; incident commander for P1 incidents.
- **Authority:** veto any release that fails the quality gate; grant and revoke system access.
- **Must not:** be the only person who can restore production. Credentials must be held in a shared vault with a Partner as break-glass holder (Document 15).

### 3.4 Project Manager

- **Purpose:** delivers projects on scope, time and budget.
- **Responsibilities:** project plan and tracker; kickoff; weekly client status report; risk and issue log; change-request log; UAT coordination; handover; closure report.
- **Authority:** prioritise tasks within the agreed scope; schedule client meetings; raise escalations.

### 3.5 Business Development

- **Purpose:** opens new markets and partnerships.
- **Responsibilities:** partner channels (hardware vendors, payment-provider relationship managers, restaurant associations); strategic accounts; market research; competitor tracking.

### 3.6 Sales

- **Purpose:** converts qualified leads into signed clients.
- **Responsibilities:** qualification; demos on the demo deployment; quotation preparation (with Finance); negotiation within discount limits; CRM hygiene; handover of a signed client to the PM.
- **Must not:** promise features the CTO has not confirmed as shipped; quote outside the approved price list; share internal documentation or source code.

### 3.7 Marketing

- **Purpose:** brand, demand generation and content.
- **Responsibilities:** website (ezentix.com) content; case studies (with client written consent); social media; campaigns; lead capture and attribution.
- **Must not:** publish client names, logos, screenshots with real data, or feature claims without approval (Document 03).

### 3.8 Business Analyst

- **Purpose:** turns client needs into testable requirements.
- **Responsibilities:** discovery workshops; Customer Requirement Document (Document 04); acceptance criteria; requirement IDs (the Client A tracker's ID scheme, such as `ORD-01` and `INV-02`, is a good model); fit/gap against Zen OS; UAT test cases.

### 3.9 Developers

- **Purpose:** build and maintain software to the engineering standard.
- **Responsibilities:** follow the Developer SOP (Document 11) and `CLAUDE.md`; write tests; open pull requests; update documentation; fix defects; support production incidents when on rota.
- **Must not:** push to `main` directly; access production data without approval; commit secrets or client data; use unapproved AI tools or third-party services with company code (Document 15).

### 3.10 UI/UX Designer

- **Purpose:** usable, consistent interfaces.
- **Responsibilities:** wireframes and prototypes; maintain the existing design system and theming (light/dark, Bengali/English); accessibility review; design handoff.

### 3.11 QA Engineers

- **Purpose:** independent verification of quality.
- **Responsibilities:** test plans; functional, regression, integration and UAT support; defect logging and verification; release sign-off recommendation (Document 12).
- **Authority:** block a release with an open Critical or High defect.

### 3.12 Finance & Administration

- **Purpose:** money, compliance and office administration.
- **Responsibilities:** invoicing and collections; GST invoices and returns with the CA; vendor payments (hosting, SMS, domains); payroll; expense control; contract register; insurance; asset register (laptops, test printers).

### 3.13 Customer Support

- **Purpose:** keeps live clients running.
- **Responsibilities:** first-line response on phone, WhatsApp, email and the in-app form; ticket logging and triage (P1–P4); how-to help; escalation to developers; restaurant staff training; monthly support report (Document 14).
- **Must not:** change production data or configuration without a logged ticket and authorisation; ask a client for passwords or OTPs.

## 4. Segregation of duties

These controls matter most while the team is small.

| Rule | Why |
|---|---|
| The person who writes a change is not the only person who approves it for production, except for a documented emergency fix, which is reviewed within 2 business days | Catches mistakes; required for client trust |
| The person who raises an invoice is not the person who records its payment | Basic financial control |
| Discounts above the Sales limit need a Partner | Margin protection |
| Production credentials are held by the CTO, and a Partner holds break-glass access | Removes the single point of failure |
| Contractors never receive production access | `docs/developer-collaboration-audit/DEVELOPER_ACCESS_MATRIX.md` |

## 5. RACI matrix

R = Responsible (does the work) · A = Accountable (one per row, approves) · C = Consulted · I = Informed.

| Activity | Mgmt | CEO/MP | CTO | PM | BD | Sales | Mktg | BA | Dev | UI/UX | QA | Fin/Admin | Support |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Company strategy & budget | A | R | C | I | C | C | C | — | — | — | — | C | — |
| Policy approval (this pack) | A | R | C | C | I | I | I | I | I | I | I | C | I |
| Lead generation | I | A | — | — | R | R | R | — | — | — | — | — | — |
| Lead qualification | — | A | C | — | C | R | I | C | — | — | — | — | — |
| Requirement collection | — | I | C | C | — | C | — | A/R | C | C | C | — | — |
| Technical feasibility & estimate | — | I | A/R | C | — | I | — | C | C | C | C | — | — |
| Solution proposal | — | A | R | C | — | C | — | R | — | C | — | I | — |
| Pricing & quotation | C | A | C | C | — | R | — | — | — | — | — | R | — |
| Discount above Sales limit | A | R | — | — | — | C | — | — | — | — | — | C | — |
| Agreement signing | A | R | C | I | — | C | — | — | — | — | — | C | — |
| Project kickoff & plan | — | I | C | A/R | — | I | — | C | C | C | C | I | I |
| UI/UX design | — | — | C | C | — | — | — | C | C | A/R | C | — | — |
| Architecture decisions | — | I | A/R | I | — | — | — | C | C | — | C | — | — |
| Development | — | — | A | C | — | — | — | C | R | C | C | — | — |
| Code review | — | — | A | — | — | — | — | — | R | — | C | — | — |
| QA & testing | — | — | A | I | — | — | — | C | C | — | R | — | — |
| Client demo & UAT | — | I | C | A | — | C | — | R | C | C | R | — | — |
| Production deployment | — | I | A/R | C | — | — | — | — | R | — | C | — | I |
| Change request approval | — | A | C | R | — | C | — | C | C | — | — | C | — |
| Invoicing & collection | — | A | — | C | — | I | — | — | — | — | — | R | — |
| Project handover | — | I | C | A/R | — | I | — | C | C | — | C | C | R |
| Support ticket handling | — | I | C | I | — | — | — | — | C | — | C | — | A/R |
| P1 production incident | I | I | A/R | I | — | — | — | — | R | — | C | — | R |
| Access grant / revoke | — | C | A/R | C | — | — | — | — | — | — | — | C | — |
| Employee onboarding / offboarding | A | R | R (IT access) | — | — | — | — | — | — | — | — | R | — |
| Marketing content & case studies | — | A | C | — | C | C | R | — | — | C | — | — | — |
| Monthly KPI review | A | R | R | R | C | C | C | — | — | — | — | R | C |

**Small-team rule:** where one person holds several roles, that person carries every R and A of those roles. The segregation rules in §4 still apply.

## 6. Approval authority summary

| Decision | Approver | Limit / threshold |
|---|---|---|
| Quotation within the standard price list | CEO / MP | **[MCR]** value threshold |
| Discount up to Sales limit | Sales | **[MCR]** % |
| Discount above Sales limit | CEO / MP | up to **[MCR]** % |
| Discount above MP limit, or below cost | Designated Partners jointly | — |
| Agreement signature | Designated Partner | — |
| Project start | CEO / MP | Advance received |
| Production release | CTO | Quality gate passed (Document 12) |
| Emergency production fix | CTO | Retrospective review within 2 business days |
| Expense | Finance → Partner | **[MCR]** thresholds |
| Hiring / termination | Designated Partners | — |
| Granting production access | CTO + Partner | Named individuals only |
