# ZEN-01 — Product Overview

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-01 |
| Document title | ZEN-01 — Product Overview |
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

## What Zen OS is

Zen OS is a software product of **eZentix Labs LLP**: a restaurant ordering, kitchen, billing, printing and operations platform for a single restaurant outlet per deployment.

## Who uses it

| User | What they do | App |
|---|---|---|
| Restaurant owner (admin) | Configure everything; orders, billing, menu, tables, inventory, employees, reports | Admin app |
| Manager | Orders, invoices, tables, inventory, employees, menu, help (limited admin) | Admin app |
| Waiter | Tables, orders, confirm customer orders, bills | Waiter app |
| Chef | Live kitchen order (KOT) board | Kitchen app |
| Diner (customer) | Scan table QR, order, pay, track | Customer app |
| Delivery rider | Accept and deliver home-delivery orders | Rider app (Android) |

## Core value

- QR/table ordering and waiter-assisted ordering in one order flow.
- Live kitchen display plus printed KOTs and bills.
- Server-enforced rules for prices, order status, payments, roles and stock.
- Inventory deduction by recipe when an order goes to the kitchen.

## Key limitations (summary)

One outlet per deployment; internet required in cloud mode; printing requires a Windows PC on site; no automatic refunds. Full list: [ZEN-11 Known Limitations](ZEN-11-Known-Limitations.md).

Sources: `CLAUDE.md`, `docs/system-design/` (esp. 25-implementation-status-matrix), code inspected during this project.
