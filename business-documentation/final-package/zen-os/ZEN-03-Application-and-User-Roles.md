# ZEN-03 — Application and User Roles

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-03 |
| Document title | ZEN-03 — Application and User Roles |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Technical Lead |
| Reviewer | Technical Lead |
| Approver | Product Owner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

> **Status labels.** **Implemented** = present in the repository (branch `from-android-print`, checked 2026-12-16). **Partially implemented** = present with known limits. **Planned** = documented design only, no code. **Not verified** = cannot be confirmed from the repository. **Production deployment of any feature is Not verified**: the deployed commit is unknown (no release tags exist).

## Roles (from `restaurant-server/utils/roles.js` and `CLAUDE.md`)

| Role | Created by | Access | Status |
|---|---|---|---|
| admin | Owner account | Everything in the admin app | Implemented |
| manager | Admin (Admin → Employees) | Orders, invoices, tables, inventory, employees, menu, help; cannot manage another manager or the admin | Implemented |
| waiter | Admin/manager | Waiter app: tables, orders, confirm customer orders, bills | Implemented |
| chef | Admin/manager | Kitchen app; may only move orders CONFIRMED→PREPARING and PREPARING→READY; cannot place orders | Implemented |
| inventory_manager | Admin | Inventory functions | Implemented in code; not described in `CLAUDE.md` rule list — Not verified in use |
| delivery (rider) | Admin/manager | Only their own delivery jobs; never staff or kitchen data | Implemented in repository |
| customer | Self (phone login) | Order, pay, track own orders | Implemented (cloud ordering requires login) |

## Rules

- There is **no public staff sign-up**; staff accounts are created by an admin or manager.
- Staff log in by phone and one-time password; in Offline Edition (local mode), by phone and PIN on an approved device.
- Every staff action on an order is recorded against the individual account.

Sources: `CLAUDE.md`, `docs/system-design/` (esp. 25-implementation-status-matrix), code inspected during this project.
