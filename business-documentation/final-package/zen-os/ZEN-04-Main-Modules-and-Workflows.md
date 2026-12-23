# ZEN-04 — Main Modules and Workflows

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-04 |
| Document title | ZEN-04 — Main Modules and Workflows |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Product Owner |
| Reviewer | Technical Lead |
| Approver | Product Owner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

> **Status labels.** **Implemented** = present in the repository (branch `from-android-print`, checked 2026-12-16). **Partially implemented** = present with known limits. **Planned** = documented design only, no code. **Not verified** = cannot be confirmed from the repository. **Production deployment of any feature is Not verified**: the deployed commit is unknown (no release tags exist).

## Order lifecycle (Implemented)

```mermaid
flowchart LR
    AP["AWAITING_PAYMENT - pay-first online"] --> PC["PENDING_CONFIRMATION - customer order"]
    PC --> C["CONFIRMED - Placed"]
    C --> PR["PREPARING"]
    PR --> R["READY"]
    R --> D["DELIVERED"]
    D --> CO["COMPLETED"]
    AP --> X["CANCELLED"]
    PC --> X
    C --> X
```

- Waiter/admin orders start CONFIRMED; customer orders start PENDING_CONFIRMATION until staff accept them.
- After an edit window (default 3 minutes, configurable) or "Start preparing", the order goes to the kitchen: status PREPARING, stock deducted and KOT created in one transaction.
- Items added after the kitchen has the order produce a change slip; READY/DELIVERED orders return to PREPARING.
- COMPLETED is applied by the system when the order is served and the bill is settled.

## Modules

| Module | Main capabilities | Status |
|---|---|---|
| Ordering | QR/table ordering, waiter and admin orders, takeaway, edits, follow-up orders | Implemented |
| Billing | Bill settle and reopen, split cash/online, combined bills | Implemented |
| Payments | Cash; UPI deep link with manual verification; PhonePe gateway (marks paid only on a checksum-verified success); pay-first online orders | Implemented |
| Refunds | No automatic refund | Not implemented |
| Kitchen | Live KOT board, alert sound | Implemented |
| Printing | KOT, change slip and bill printing via the print service (LAN, USB share, driverless USB); durable queue | Implemented |
| Android printing | Design documents only | Planned |
| Menu | Sections, schedules and menu times, sold-out-today, bulk edit, import, add-ons | Implemented |
| Tables | Tables, QR codes, sessions, waitlist | Implemented |
| Inventory | Recipe deduction, purchases, wastage, low-stock alerts, making cost | Implemented; Inventory V3 behind a flag (off by default) |
| Staff | Employees, duty/attendance with history, leave, reviews | Implemented (product feature for restaurants) |
| Engagement | Coupons, push offers, call-waiter, reviews, in-app support form | Implemented |
| Home delivery | Delivery jobs, riders, OTP drop, cash custody | Implemented in repository; production Not verified |
| Insights | Sales and item analytics, exports | Implemented |
| Languages | English and Bengali (admin, waiter, kitchen) | Implemented |
| Offline Edition | Local server and PIN login | Partially implemented; sync Planned and not approved |

Sources: `CLAUDE.md`, `docs/system-design/` (esp. 25-implementation-status-matrix), code inspected during this project.
