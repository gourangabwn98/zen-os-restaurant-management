# ZEN-02 — Product Architecture Overview

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-02 |
| Document title | ZEN-02 — Product Architecture Overview |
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

## Components

| Component | Folder | Technology | Status |
|---|---|---|---|
| Backend (the only backend) | `restaurant-server/` | Node.js, Express, Mongoose (MongoDB), Socket.IO | Implemented |
| Admin / POS app | `admin/` | React, Vite, PWA | Implemented |
| Customer ordering app | `customer/` | React, Vite, PWA | Implemented |
| Waiter app | `waiter/` | React, Vite, PWA | Implemented |
| Kitchen display app | `kitchen/` | React, Vite, PWA | Implemented |
| Delivery rider app | `delivery-app/` | React Native (Android) | Implemented in repository; distribution Not verified |
| Print service | `print-service/` | Node.js, packaged Windows executable, runs on-premises | Implemented |
| Offline Edition (local server on restaurant PC) | `restaurant-server/local/`, `docs/offline-edition/` | Same backend in local mode | Partially implemented |

## Architecture rules (from `CLAUDE.md`)

1. **One backend and one database per deployment.** No multi-tenant resolution.
2. **The backend is authoritative** for price, order status, order source, payment status, employee role and stock.
3. **Order status is a strict state machine** with role-based transitions.
4. **Print jobs are idempotent** (one KOT per order; change slips for later edits).
5. **Real-time rooms are role-scoped**; the kitchen receives data stripped of customer personal details. (Known defect: legacy events still send order data to a general room that unauthenticated connections can join — see ZEN-11.)

## Hosting

Backend on Render, three web apps on Vercel and MongoDB Atlas are **inferred** from configuration, **Not verified**. Kitchen app hosting is unknown. The print service runs on a Windows PC at the restaurant.

```mermaid
flowchart LR
    D["Staff and diner devices"] --> W["Web apps"]
    D --> B["Backend API and real-time"]
    W --> B
    B --> DB["Database"]
    B --> X["Integrations: payments, login, messaging, images"]
    P["Print service on restaurant PC"] --> B
    P --> PR["Printers"]
```

Sources: `CLAUDE.md`, `docs/system-design/` (esp. 25-implementation-status-matrix), code inspected during this project.
