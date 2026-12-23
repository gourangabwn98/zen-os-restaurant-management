# 14 — Customer Support SOP

| Field | Value |
|---|---|
| Document ID | EZL-BOD-14 |
| Version | 0.1 (Draft) |
| Owner | Customer Support lead (covered by the technical owner until staffed) |
| Approver | CEO / Managing Partner |
| Related | [07 Communication §7](07-Communication-and-Reporting-Policy.md#7-incident-reporting) · [08 Handover](08-Customer-Agreement-and-Handover.md) |

## 1. Purpose

This SOP defines how eZentix Labs receives, prioritises, resolves and reports client support requests for live Zen OS deployments and delivered projects.

## 2. Current state (evidence)

| Item | Evidence | Status |
|---|---|---|
| In-app Help page with guides and contact details (phone, email, WhatsApp) | `admin/src/pages/admin/HelpPage.jsx` | Implemented. Shows company name "CharubalaInc LLP" (gap G-01) |
| "Send to support" form → `SupportTicket` (name, phone, subject, message, optional order; status `OPEN`/`RESOLVED`) | `POST /api/support`; `GET /api/support/my` (the requester's own tickets) | Implemented |
| A ticket lands in **the client's own database**. There is no eZentix-side console to list, assign, prioritise or resolve tickets across clients; no priority, assignee or SLA timestamps | Routes have only create and my-tickets | **Partially Implemented**. Support staff cannot currently see tickets centrally. The controller "best-effort notifies the restaurant" (code comment) |
| Support SLAs, tiers, rota | Draft only (outside repo) | Not Implemented **[MCR]** |

> **Important:** because tickets sit inside each client's database without a vendor-side inbox, eZentix needs a separate central ticket tool (help-desk, shared inbox or tracker) **[MCR]**. Until then, support must log every phone/WhatsApp/email contact there by hand.

## 3. Support channels and hours

| Channel | Use | Hours |
|---|---|---|
| Phone | P1/P2 urgent issues | **[MCR]** |
| WhatsApp Business | Day-to-day issues, screenshots | **[MCR]** |
| Email | Non-urgent issues, formal requests | **[MCR]** |
| In-app form | Any; creates a record in the client deployment | 24×7 submission, handled in business hours |
| On-site visit | Hardware, network, training | By appointment; chargeable outside contract |

Restaurants trade in evenings and on weekends and holidays. Management must decide the after-hours P1 cover per tier **[MCR]**.

## 4. Priority definitions and targets

Response = first human acknowledgement. Resolution = service restored, or a workaround in place. Targets are **[MCR]** placeholders until tiers are approved. The draft mapping proposes response targets per tier; adopt or change them.

| Priority | Definition | Zen OS examples | Response target | Update frequency | Resolution / workaround target |
|---|---|---|---|---|---|
| **P1 Critical** | Outlet cannot take orders or bill; suspected data breach; payments recorded wrongly | Backend down; all apps fail to log in | **[MCR]** | Every **[MCR]** min | **[MCR]** |
| **P2 High** | Major function down, with a workaround | KOT not printing; online payment failing; kitchen screen not updating | **[MCR]** | **[MCR]** | **[MCR]** |
| **P3 Normal** | Minor bug, single user or device | One waiter can't log in; wrong label | **[MCR]** | Daily | **[MCR]** |
| **P4 Request** | How-to, configuration, feature request | Add a menu item; new report request | **[MCR]** | On progress | Scheduled |

## 5. Ticket workflow

```mermaid
flowchart LR
    A["Contact received"] --> B["Log ticket and verify caller"]
    B --> C["Set priority P1 to P4"]
    C --> D{"Known issue or how-to?"}
    D -- "Yes" --> E["Give fix or workaround"]
    D -- "No" --> F["L2: developer investigates"]
    F --> G{"Code fix needed?"}
    G -- "Yes" --> H["Defect to tracker, fix via Developer SOP"]
    G -- "No" --> E
    H --> E
    E --> I["Client confirms"]
    I --> J["Close ticket with root cause category"]
```

| Step | Rule |
|---|---|
| Log | Every contact gets a ticket ID: client code, contact, channel, description, screenshots, time |
| Verify | Confirm the caller is a listed contact for that client before any account change |
| Prioritise | Per §4; upgrade if the impact grows |
| L1 (Support) | Known fixes, how-to, configuration via admin screens with client permission, restarting the print service on the client PC (with client present) |
| L2 (Developer) | Logs, data checks, defects. Production data access only per Document 15 |
| L3 (CTO) | Architecture, P1 incidents, security |
| Close | Only after client confirmation, or after **[MCR]** days without a reply following two follow-ups; record a root-cause category |

## 6. First-line runbook (common issues)

| Symptom | First checks | Workaround |
|---|---|---|
| KOT / bill not printing | Is the print PC on and online? Is the print service running? Is the printer powered, with paper, and does it show online? Is only one print bridge connected? Jobs older than 30 minutes are skipped automatically | Kitchen screen still shows orders; write a paper KOT |
| Kitchen screen not updating | Refresh; check internet; enable sound prompt | Waiter calls orders to the kitchen |
| Staff can't log in | Correct phone number? Account active in Admin → Employees? OTP delivery (SMS provider) | Admin places orders from the admin console |
| Customer QR shows an error | QR base URL configured; table QR regenerated after a domain change | Waiter takes the order |
| Online payment stuck "pending" | Do not mark as paid manually without checking the gateway dashboard | Accept cash/UPI and verify manually |
| Duty status looks OFF | Duty ends only on explicit action; a failed read keeps the last state | Ask the employee to refresh |
| Whole system down | Check `/api/health`; escalate P1 to the CTO immediately | Paper KOT and cash procedure given at handover |

## 7. Security rules for support

- Never ask for, accept or record OTPs, PINs or passwords.
- Never mark an order PAID on a client's behalf. Payment status changes are the client staff's action, or a verified gateway result.
- Remote access to a client PC only with the client present and consenting; end the session when done.
- Do not export or copy client data to personal devices or chats.

## 8. Escalation and communication

Follow Document 07 §6 (escalation) and §7 (incident reporting). P1 incidents trigger client notification template T9 (Document 13 §5) and an incident report within 3 business days.

## 9. Knowledge base

Every resolved ticket with a reusable answer becomes a knowledge-base article (symptom, cause, fix, workaround). The admin app's in-app guides are the client-facing starting point. Internal articles live in **[MCR tool]**.

## 10. Reporting

Monthly support report per client and in total: tickets by priority and category, response and resolution against target, incidents, repeat issues, top feature requests, and client satisfaction (CSAT) if collected. It feeds the KPI dashboard (Document 16 §7).
