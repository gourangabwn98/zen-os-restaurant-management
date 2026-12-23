# 07 — Communication & Reporting Policy

| Field | Value |
|---|---|
| Document ID | EZL-BOD-07 |
| Version | 0.1 (Draft) |
| Owner | Project Manager (covered by CEO / MP until staffed) |
| Approver | CEO / Managing Partner |
| Templates | [DAILY-REPORT-TEMPLATE](templates/DAILY-REPORT-TEMPLATE.md) · [MEETING-MINUTES-TEMPLATE](templates/MEETING-MINUTES-TEMPLATE.md) · status report in [16 §6](16-Performance-and-KPI-Framework.md#6-project-status-reporting-templates) |

## 1. Purpose

This policy defines how information flows inside eZentix Labs and between eZentix Labs and its clients: what is reported, how often, to whom, on which channel, and how problems are escalated.

## 2. Current state (evidence)

| Item | Evidence | Status |
|---|---|---|
| Client-facing completion reports | `docs/HOTEL_KHOAI_CHANGE_ROUND.md` final report (verification method, completion table, owner actions, open decisions) | Implemented (one instance). Good model for release notes |
| Client action checklists | `docs/phonepe-integration/CLIENT_ACTION_CHECKLIST.md` | Implemented |
| Internal daily/weekly reporting, meetings, minutes | No evidence | Not Verifiable **[MCR]** |
| Communication tools | No evidence (Help page lists phone, email, WhatsApp for clients) | **[MCR]** |

## 3. Channels

| Purpose | Channel | Rule |
|---|---|---|
| Internal quick discussion | Team chat **[MCR: e.g. Slack / Google Chat / WhatsApp group]** | No secrets, credentials or client personal data |
| Internal decisions | Recorded in the tracker or meeting minutes | Chat is not a record |
| Client formal communication (scope, price, approvals, notices) | Company email | Every commitment in writing |
| Client day-to-day coordination | Company WhatsApp Business number | Summarise decisions by email within 24 h |
| Client support | Support channels in Document 14 | Every contact becomes a ticket |
| Credentials exchange | Password manager share or the client's own dashboard invite | **Never** plain-text email or chat (as the PhonePe client checklist already requires) |
| Code discussion | Pull request comments | |

## 4. Internal reporting

### 4.1 Daily employee report

| Item | Rule |
|---|---|
| Who | Every employee and contractor |
| When | By **[MCR]** each working day |
| Where | Template: [DAILY-REPORT-TEMPLATE](templates/DAILY-REPORT-TEMPLATE.md), posted in **[MCR channel / tool]** |
| Content | Done today (with ticket/requirement IDs), plan for tomorrow, blockers, hours by project |
| Reviewed by | Line manager / PM, same or next morning |

### 4.2 Daily team meeting (stand-up)

| Item | Rule |
|---|---|
| Duration | 15 minutes maximum, same time daily **[MCR]** |
| Attendees | Delivery team; PM facilitates |
| Agenda | Each person: yesterday, today, blockers. Problems are parked for follow-up, not solved in the stand-up |
| Output | Blockers logged in the tracker with owners |

### 4.3 Weekly project review

| Item | Rule |
|---|---|
| When | Weekly, per active project **[MCR day]** |
| Attendees | PM, technical lead, QA; CEO / MP optional |
| Agenda | Milestone progress, RAG status, effort vs estimate, defects, risks, change requests, open decisions, client dependencies |
| Output | Updated tracker; weekly client status report sent the same day |

### 4.4 Monthly management review

| Item | Rule |
|---|---|
| When | First week of each month |
| Attendees | Designated Partners, CTO, PM, Finance, Sales/Support leads |
| Inputs | Monthly KPI dashboard (Document 16 §7); department reports (§4.5); risk register; security status |
| Agenda | Revenue and collections; pipeline; project health; support performance; security and incidents; hiring; policy changes; decisions needed |
| Output | Minutes with decisions, owners and dates |

### 4.5 Department reporting (monthly, to the management review)

| Department | Report contents |
|---|---|
| Sales / BD | Leads by source, qualified leads, proposals, wins/losses with reasons, pipeline value, forecast |
| Marketing | Campaigns run, leads generated, cost per lead, website traffic, content published |
| Delivery (PM) | Projects by RAG, milestones met/missed, estimate accuracy, change requests, UAT outcomes |
| Engineering (CTO) | Releases, defects escaped to production, test pass rate, CI status, security findings open/closed, dependency audit status |
| Support | Tickets by priority, response/resolution times vs SLA, top issue categories, incidents |
| Finance | Revenue, invoices raised, collections, overdue receivables by age, vendor costs, cash position |

## 5. Client communication

| Communication | Frequency | Owner | Content |
|---|---|---|---|
| Kickoff | Once | PM | Scope, plan, roles, channels, dependencies |
| Weekly status report | Weekly during delivery | PM | Template in Document 16 §6 |
| Milestone / release notes | Each release | PM + CTO | What changed, how it was verified, actions the client must take, known issues. Follow the structure of the Client A final report |
| UAT invitation and sign-off | Per UAT cycle | PM | Build link, test cases, deadline |
| Planned maintenance notice | At least **48 hours** before; outside peak service hours | CTO / Support | Window, impact, contact |
| Incident notification | Per §7 | CTO / Support | Impact, workaround, next update time |
| Monthly service report (live clients) | Monthly | Support lead | Uptime (once measured), tickets, incidents, upcoming changes |
| Renewal notice | **[MCR]** days before term end | Finance / Sales | |

**Response-time standard for client messages (non-support):** acknowledge within 4 business hours; substantive reply within 1 business day. Support tickets follow Document 14.

**Business hours:** **[MCR]** (e.g. 10:00–19:00 IST, Monday–Saturday, excluding notified holidays). Restaurant clients operate in evenings and weekends, so the after-hours coverage for P1 incidents must be defined in the support tier.

## 6. Escalation procedure

| Level | Who | When to escalate | Response expected |
|---|---|---|---|
| L1 | Team member → PM / Support lead | Blocker not resolvable within half a day; any client complaint | Same day |
| L2 | PM → CTO (technical) or CEO / MP (commercial) | Milestone at risk; defect with client impact; scope dispute; overdue client dependency > 3 days | Within 1 business day |
| L3 | CTO / MP → Designated Partners | Contract, legal or financial exposure; P1 incident > 2 hours; data breach suspected; client threatens termination | Immediately |

Escalate with: what happened, impact, what has been tried, decision needed, deadline.

## 7. Incident reporting

| Severity | Definition (Zen OS examples) | Internal notify | Client notify |
|---|---|---|---|
| **P1 Critical** | Backend down; no outlet can take orders; suspected data breach; payments marked wrongly | CTO + Partners immediately | Within **[MCR]** minutes of detection, then updates every **[MCR]** minutes |
| **P2 High** | Major function broken with a workaround (KOT not printing, online payment failing) | CTO within 30 min | Within **[MCR]** hours |
| **P3 Normal** | Minor bug, single user | Ticket | Per support SLA |
| **P4 Request** | How-to or feature request | Ticket | Per support SLA |

**Post-incident:** every P1 and P2 gets a written incident report within **3 business days**: timeline, root cause, impact (clients, orders, data), fix, prevention actions with owners. Personal-data incidents are assessed for notification duties under the DPDP Act 2023. ⚖ Legal review required for notification timelines and content. Note: the repository already carries one unresolved personal-data exposure (client customer data inside committed archives, `docs/developer-collaboration-audit/RISK_REGISTER.md` R02), which should be assessed under this procedure.

## 8. Meeting documentation

- Every client meeting and every internal meeting that makes a decision produces minutes from the [template](templates/MEETING-MINUTES-TEMPLATE.md).
- Minutes go to attendees within **24 hours**.
- Each action has one owner and a due date. Actions move into the project tracker.
- Client decisions in minutes are confirmed by the client by reply email.
- Minutes are stored in the project folder (client meetings) or the management folder (internal) **[MCR location]**.

## 9. Records retention

| Record | Retention |
|---|---|
| Client contracts, CRDs, change requests, acceptance | Contract term + **[MCR]** years ⚖ |
| Invoices and financial records | As required by GST and tax law (CA to confirm) ⚖ |
| Meeting minutes, status reports | **[MCR]** years |
| Incident reports | **[MCR]** years |
| Daily reports | **[MCR]** months |
