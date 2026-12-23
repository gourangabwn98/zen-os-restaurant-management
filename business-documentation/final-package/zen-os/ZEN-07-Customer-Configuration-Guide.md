# ZEN-07 — Customer Configuration Guide

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-07 |
| Document title | ZEN-07 — Customer Configuration Guide |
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

Restaurant settings live in the database (`RestaurantProfile`), so an admin changes them without a redeploy.

| Area | Where | What to set | Notes |
|---|---|---|---|
| Profile | Admin → Profile | Name, logo, address, GSTIN, FSSAI as printed on bills | Public profile currently exposes the whole profile (known issue) |
| Tax and charges | Admin → Profile | GST rate, service charge | Delivery fee and packing charge fields exist but are not applied in pricing (known issue) |
| Payments | Admin → Profile → Payment | Payment mode (cash/online/both), UPI ID and payee name | Gateway credentials are server configuration, not admin settings |
| Order flow | Admin → Profile | Edit window before kitchen (default 3 min), business-day end time | |
| Menu | Admin → Menu | Sections, items, prices, food type, add-ons, schedules, menu times | Sold-out-today resets at business-day end |
| Tables | Admin → Tables | Tables, capacity, QR | Regenerate and reprint QR if the customer app address changes |
| Employees | Admin → Employees | Managers, waiters, chefs, riders | |
| Printers | Admin → Printer | Register print devices; print roles KOT/bill/both | One print service per outlet (two connected services double-print) |
| Delivery | Delivery settings (admin) | Range, COD/online | Home delivery production status Not verified |
| Inventory | Admin → Inventory | Items, recipes, suppliers | V3 behind a server flag |
| Language/theme | Each app | English/Bengali; light/dark | |

Record the final configuration in the handover document.
