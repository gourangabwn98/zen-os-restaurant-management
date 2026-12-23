# 16 — Performance & KPI Framework

| Field | Value |
|---|---|
| Document ID | EZL-BOD-16 |
| Version | 0.1 (Draft) |
| Owner | CEO / Managing Partner |
| Approver | Designated Partners |
| Covers | Employee performance evaluation framework · project status reporting templates · monthly business KPI dashboard specification |
| Related | [02 Roles](02-Roles-and-Responsibilities.md) · [07 Communication](07-Communication-and-Reporting-Policy.md) |

> All targets marked **[MCR]** must be set by management. No baseline data exists in the repository for business KPIs; the first 3 months of measurement should establish baselines before targets are fixed.

## 1. Purpose

This document defines how eZentix Labs measures employee performance, reports project status and tracks the health of the business each month.

## 2. Employee performance evaluation framework

### 2.1 Principles

- Objective and evidence-based: measured from the tracker, PRs, tickets and reports, not impressions.
- Balanced: delivery, quality, collaboration and growth.
- Transparent: goals agreed at the start of each cycle.
- Fair to a small team: roles combine, so goals reflect the actual mix of work.

### 2.2 Cycle

| Event | Frequency | Participants |
|---|---|---|
| Goal setting | Start of each half-year **[MCR]** | Employee + manager |
| 1:1 check-in | Monthly | Employee + manager |
| Mid-cycle review | Quarterly | Employee + manager |
| Formal appraisal | Half-yearly or annually **[MCR]** | Employee + manager + Partner |

### 2.3 Scoring

| Rating | Meaning |
|---|---|
| 5 — Outstanding | Consistently exceeds all goals; raises the team's standard |
| 4 — Exceeds | Exceeds most goals |
| 3 — Meets | Meets goals reliably |
| 2 — Partially meets | Some goals missed; improvement plan agreed |
| 1 — Does not meet | Most goals missed; formal performance improvement plan |

**Weighting:** Role KPIs 60% · Competencies 25% · Growth goals 15% **[MCR]**.

### 2.4 Role KPIs (examples, targets **[MCR]**)

| Role | KPIs |
|---|---|
| Developer | Tasks completed vs committed; estimate accuracy; PRs passing the gate first time; defects escaped to production attributable to their changes; review turnaround |
| QA | Test-case coverage of requirements; defects found before vs after release; fix verification time |
| Project Manager | Milestones on time; estimate vs actual effort; client status reports sent on time; change requests logged before work; client satisfaction |
| Business Analyst | CRDs baselined on time; requirement-related defects; UAT first-pass rate |
| Sales | Qualified leads; proposals sent; win rate; average deal value; quote turnaround; CRM hygiene |
| Marketing | Leads by channel; cost per lead; content output; website enquiries |
| Support | First response within SLA; resolution within target; CSAT; knowledge-base articles written; repeat-issue rate |
| Finance & Admin | Invoices raised on time; days sales outstanding; overdue >60 days; statutory filings on time |
| CTO | Production availability; P1 incidents; security findings closed; release frequency; CI health; team capability |

### 2.5 Competencies (all roles)

Ownership · communication (including written records) · quality mindset · security and confidentiality behaviour · collaboration · client focus · learning.

### 2.6 Performance improvement

A rating of 2 or below triggers a documented improvement plan with specific goals, support and a review date (30–90 days). ⚖ Legal review required for any action that may lead to termination.

### 2.7 Probation review

At the end of probation **[MCR]** days: confirm, extend or end, based on the 30/60/90-day goals in Document 10 §3.4.

## 3. Project performance indicators

| KPI | Definition |
|---|---|
| Schedule variance | (Actual − planned milestone date) in days |
| Effort variance | (Actual − estimated hours) ÷ estimated hours |
| Change-request volume | Count and value of approved CRs per project |
| UAT first-pass rate | Requirements accepted in the first UAT cycle ÷ total |
| Escaped defects | Defects found by the client after go-live, per release |
| Project margin | (Revenue − direct cost) ÷ revenue, at closure |

## 4. Process KPIs (from Document 01)

| Stage | KPI |
|---|---|
| Lead → qualified | % of leads qualified |
| Proposal → won | Win rate (count and value) |
| Quote turnaround | Days from CRD baseline to quotation sent |
| Agreement → kickoff | Days |
| Go-live → final payment | Days to collect |
| Support | First response within SLA %; resolution within target % |
| Renewal | Renewal rate (by count and value) |

## 5. RAG definitions

| RAG | Meaning |
|---|---|
| 🟢 Green | On track for scope, schedule and budget |
| 🟡 Amber | At risk; recovery plan in place; no client-visible impact yet |
| 🔴 Red | Milestone will be missed or budget exceeded without intervention; escalated |

## 6. Project status reporting templates

### 6.1 Weekly client status report

> Subject: `<Project>` — weekly status, week ending `<date>`
>
> | Item | Status |
> |---|---|
> | Overall | 🟢 / 🟡 / 🔴 |
> | Current phase | |
> | Next milestone / date | |
>
> **Completed this week:** `<bullets with requirement IDs>`
> **Planned next week:** `<bullets>`
> **Waiting on you:** `<client dependencies, with dates>`
> **Risks / issues:** `<item — impact — action>`
> **Change requests:** `<CR-ID — status>`
> **Decisions needed:** `<question — by date>`

### 6.2 Internal weekly project review (per project)

| Field | Value |
|---|---|
| Project ID / RAG | |
| Milestones: planned vs forecast | |
| Effort: estimate vs actual to date | |
| Defects open by severity | |
| Top 3 risks | |
| Change requests pending | |
| Decisions overdue | |
| Help needed from management | |

### 6.3 Monthly portfolio summary (for the management review)

| Project | Client code | Phase | RAG | Next milestone | Schedule variance | Effort variance | Billed to date | Outstanding | Notes |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

### 6.4 Release report

Use the structure from the Client A completion report (`docs/HOTEL_KHOAI_CHANGE_ROUND.md`): how it was verified · completion table (ID, requirement, status, files, tests, notes) · API/data changes · client actions · open decisions · known issues.

## 7. Monthly business KPI dashboard — specification

### 7.1 Purpose and audience

One page that the Designated Partners review at the monthly management meeting (Document 07 §4.4). Built in **[MCR tool: spreadsheet / BI tool]**. Data owners update their sections by the **[MCR]** working day of each month.

### 7.2 Layout

| Section | Position |
|---|---|
| Header: month, prepared by, data as of | Top |
| Row 1: headline tiles (6) | Revenue · Cash collected · Overdue receivables · Active clients/outlets · Win rate · P1 incidents |
| Row 2: Financial | Revenue trend (12 months, recurring vs one-time); receivables ageing |
| Row 3: Sales & marketing | Funnel (leads → qualified → proposals → won); leads by source |
| Row 4: Delivery | Projects by RAG; milestones on time %; effort variance |
| Row 5: Product & engineering | Releases; escaped defects; test/CI health; open security findings by severity |
| Row 6: Support & clients | Tickets by priority; SLA attainment; uptime; renewals due in 90 days |
| Row 7: People | Headcount; joiners/leavers; open positions |
| Footer: decisions needed | Free text |

### 7.3 KPI definitions

| # | KPI | Formula | Source | Owner | Target |
|---|---|---|---|---|---|
| F1 | Revenue (month) | Sum of invoiced revenue excl. GST, split recurring / one-time / pass-through | Accounting | Finance | **[MCR]** |
| F2 | Monthly recurring revenue (MRR) | Sum of active subscriptions normalised to monthly | Contract register | Finance | **[MCR]** |
| F3 | Cash collected | Receipts in the month | Bank / accounting | Finance | **[MCR]** |
| F4 | Days sales outstanding (DSO) | Receivables ÷ revenue × days in period | Accounting | Finance | **[MCR]** |
| F5 | Overdue receivables | Amount >30 / >60 / >90 days | Accounting | Finance | **[MCR]** |
| F6 | Gross margin | (Revenue − direct costs) ÷ revenue | Accounting + timesheets | Finance | **[MCR]** |
| F7 | Infrastructure cost ratio | Hosting + third-party costs ÷ recurring revenue | Vendor bills | Finance / CTO | **[MCR]** |
| S1 | New leads | Count by source | CRM | Sales | **[MCR]** |
| S2 | Lead → qualified % | Qualified ÷ leads | CRM | Sales | **[MCR]** |
| S3 | Win rate | Won ÷ (won + lost) | CRM | Sales | **[MCR]** |
| S4 | Pipeline value | Sum of open proposals × stage probability | CRM | Sales | **[MCR]** |
| S5 | Cost per lead | Marketing spend ÷ leads | Marketing + CRM | Marketing | **[MCR]** |
| D1 | Projects by RAG | Count | Tracker | PM | 0 Red |
| D2 | Milestones on time % | On-time ÷ due | Tracker | PM | **[MCR]** |
| D3 | Effort variance | Per §3 | Tracker | PM | **[MCR]** |
| E1 | Releases to production | Count | Release log | CTO | — |
| E2 | Escaped defects | Client-found defects after release | Tracker | CTO | **[MCR]** |
| E3 | Quality-gate health | Backend tests passing %; builds green; lint/i18n clean | CI (once built) | CTO | 100% |
| E4 | Open security findings | Count by severity | Risk register | CTO | 0 Critical |
| E5 | Dependency advisories | Critical/High per app | `npm audit` | CTO | 0 Critical |
| C1 | Active clients / outlets | Count | Client register | Support | — |
| C2 | Uptime % | Per monitored component | Uptime monitor (to be built) | CTO | **[MCR]** |
| C3 | Tickets by priority | Count | Ticket tool | Support | — |
| C4 | SLA attainment | Response within target ÷ tickets | Ticket tool | Support | **[MCR]** |
| C5 | P1 incidents | Count, total duration | Incident log | CTO | 0 |
| C6 | CSAT | Average survey score | Survey | Support | **[MCR]** |
| C7 | Renewals due (90 days) / renewal rate | Count, % | Contract register | Finance / Sales | **[MCR]** |
| P1 | Headcount, joiners, leavers | Count | HR | Admin | — |

### 7.4 Data availability today

| KPI group | Data source exists? |
|---|---|
| Financial (F1–F7) | Not Verifiable (accounting system unknown) **[MCR]** |
| Sales & marketing (S1–S5) | Not Implemented (no CRM evidenced) |
| Delivery (D1–D3) | Not Implemented (no tracker evidenced) |
| Engineering (E1–E5) | Partially: tests and `npm audit` can be run; no CI or release log |
| Clients & support (C1–C7) | Partially: tickets exist per client database only; no uptime monitor |

The dashboard therefore depends on roadmap items in [gap-analysis/IMPROVEMENT-ROADMAP.md](gap-analysis/IMPROVEMENT-ROADMAP.md) (CRM, tracker, ticket tool, CI, uptime monitoring).

> **Not to be confused with:** the Zen OS product's own Insights/analytics screens, which report a *restaurant client's* sales. Those are product features, not eZentix business KPIs.
