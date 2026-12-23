# MGT-05 — KPI Framework

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-MGT-05 |
| Document title | KPI Framework |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Reviewer | Finance & Administration; Technical Lead |
| Approver | Designated Partners [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | Quarterly |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

## 1. Principles

- No targets are set: no baseline data exists in the repository. Measure for the first three months, then set targets [MCR].
- Each KPI has one owner and one data source. A KPI without a data source is shown as "not measurable yet".
- Zen OS's own analytics screens report a **restaurant client's** sales; they are product features, not eZentix Labs LLP business KPIs.

## 2. KPIs

| ID | KPI | Formula | Data source | Owner | Measurable today? | Target |
|---|---|---|---|---|---|---|
| F1 | Revenue (month) | Invoiced revenue excl. GST, split recurring / one-time / pass-through | Accounting | Finance | No (accounting tool [MCR]) | [MCR] |
| F2 | Monthly recurring revenue | Active subscriptions normalised monthly | Contract register | Finance | No | [MCR] |
| F3 | Cash collected | Receipts in month | Bank / accounting | Finance | No | [MCR] |
| F4 | Days sales outstanding | Receivables ÷ revenue × days | Accounting | Finance | No | [MCR] |
| F5 | Overdue receivables | Amount > 30 / 60 / 90 days | Accounting | Finance | No | [MCR] |
| F6 | Gross margin | (Revenue − direct cost) ÷ revenue | Accounting + timesheets | Finance | No | [MCR] |
| S1 | New leads by source | Count | Lead register / CRM | Sales & BD | No (CRM [MCR]) | [MCR] |
| S2 | Lead → qualified | Qualified ÷ leads | CRM | Sales & BD | No | [MCR] |
| S3 | Win rate | Won ÷ (won + lost) | Quotation register | Sales & BD | No | [MCR] |
| D1 | Projects by RAG | Count | Tracker | Project Manager | No (tracker [MCR]) | 0 Red |
| D2 | Milestones on time | On-time ÷ due | Tracker | Project Manager | No | [MCR] |
| D3 | Effort variance | (Actual − estimate) ÷ estimate | Tracker | Project Manager | No | [MCR] |
| E1 | Releases to production | Count | Release log | Technical Lead | No (no tags/log yet) | — |
| E2 | Escaped defects | Client-found defects after release | Support log | Technical Lead | No | [MCR] |
| E3 | Quality-gate health | Test suites passing, builds green | CI (not yet built) | Technical Lead | Partly (can be run manually) | 100% |
| E4 | Open security findings | Count by severity | Risk register | Technical Lead | Yes | 0 High |
| E5 | Dependency advisories | Critical/High per app | `npm audit` | Technical Lead | Yes (manual) | 0 Critical |
| C1 | Active clients / outlets | Count | Client register | Customer Support | No | — |
| C2 | Uptime | Monitored availability | Uptime monitor (not yet built) | Technical Lead | No | [MCR] |
| C3 | Tickets by severity | Count | Support log | Customer Support | No (central log not yet in use) | — |
| C4 | Response within target | Within target ÷ tickets | Support log | Customer Support | No (targets [MCR]) | [MCR] |
| C5 | SEV-1 incidents | Count, duration | Incident register | Technical Lead | Yes | 0 |
| C6 | Renewals due in 90 days | Count | Contract register | Finance | No | — |
| P1 | Headcount, joiners, leavers | Count | HR records | Managing Partner | No | — |
| G1 | Open management decisions | Count by age | MGT-03 | Managing Partner | Yes | [MCR] |
| G2 | Documents past review date | Count | Document register | Managing Partner | Yes | 0 |

## 3. Monthly dashboard layout

1. Headline: revenue, cash collected, overdue, active outlets, win rate, SEV-1 incidents.
2. Finance: revenue trend; receivables ageing.
3. Sales: funnel; leads by source.
4. Delivery: projects by RAG; milestones on time.
5. Engineering and security: releases; escaped defects; open findings; advisories.
6. Clients and support: tickets by severity; renewals due.
7. Governance: open decisions; documents past review.
8. Decisions needed.

## 4. Employee performance (summary)

Role KPIs (60%), competencies (25%) and growth goals (15%) [MCR weighting], rated 1–5, reviewed half-yearly [MCR]. Detail: Phase 1 Doc 16 in `archive/phase-1-originals/`.
