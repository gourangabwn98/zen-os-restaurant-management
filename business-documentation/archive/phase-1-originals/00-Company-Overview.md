# 00 — Company Overview

| Field | Value |
|---|---|
| Document ID | EZL-BOD-00 |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Approver | Designated Partners **[MCR]** |
| Review cycle | Annually, or when the business model changes |

## 1. Purpose

This document records what is known about eZentix Labs LLP, its products and its way of working, and separates verified facts from items management must confirm. Every other document in this pack builds on it.

## 2. Company identity

| Item | Known value | Evidence / status |
|---|---|---|
| Legal name | eZentix Labs LLP | Commissioning brief. **[MCR]** Confirm exact registered name, LLPIN, registered office, GSTIN, PAN |
| Website | https://www.ezentix.com | Brief; the customer app footer links "Powered by eZentix Labs" to `https://ezentix.com` (`customer/src/pages/ProfilePage.jsx`) — **Implemented** |
| Legal form | Limited Liability Partnership (Indian LLP Act, 2008 assumed) | **[MCR]** Confirm number of Designated Partners and partner roles |
| Market | India (INR, GST, UPI/PhonePe, Indian regulatory references throughout the code and docs) | Inferred from code — **Implemented** in product |
| **Entity-name inconsistency** | The admin app's Help page shows the support company as **"CharubalaInc LLP"** (`admin/src/pages/admin/HelpPage.jsx`), while the customer app credits **"eZentix Labs"** | **[MCR]** Decide which entity contracts with clients, owns the IP, and appears in client-facing apps. See gap G-01 |
| Product brand names | "Zen OS" (product / docs), "Sohoj" (package names, print-service executable `SohojPrintService.exe`) | **Implemented** in repo. **[MCR]** Confirm the official brand architecture |
| Team size and headcount | Not determinable. Git history shows one primary contributor account (≈98% of commits) | **[MCR]** |

## 3. Business model

### 3.1 Evidenced lines of business

| Line of business | Evidence | Status |
|---|---|---|
| **SaaS / licensed software product: Zen OS restaurant POS & operations suite** | This repository: one backend, five web/mobile apps, an on-premises print bridge. A draft commercial model (tiers, one-time fees, SLA, dunning) exists in `POS-Service-Legal-Mapping.md` (outside repo, v0.1, prices explicitly "suggested placeholders") | Product **Implemented**. Commercial model **Partially Implemented** (draft only) |
| **Client-specific customisation and change rounds** | `docs/HOTEL_KHOAI_CHANGE_ROUND.md`: a 60-item client change tracker implemented with item IDs, tests and a completion report; client branding per app (`*/src/brand.js`) | **Implemented** (one recorded instance) |
| **Implementation and on-site setup services** | Print-service release packages per client update (`print-service/client-update-2026-10-09`, `-10-10`), setup guides (`docs/offline-edition/11-local-setup-and-recovery.md`), hardware notes | **Partially Implemented** (practised, not productised) |
| **Third-party onboarding support for clients** | `docs/phonepe-integration/CLIENT_ACTION_CHECKLIST.md`: KYC, credentials, UAT sign-off checklist for the client | **Implemented** (one instance) |
| **Custom software development for other clients (non-restaurant)** | Implied by "IT software development company" in the brief. No other client projects are in this repository | **Not Verifiable** **[MCR]** |
| **Use of external contractors** | `docs/developer-collaboration-audit/`: a plan for three contractors (Android printing, payments, offline sync) with access matrix and IP controls | **Partially Implemented** (planned; no evidence contractors were engaged) |

### 3.2 Revenue streams to confirm **[MCR]**

| Stream | Evidence | Decision needed |
|---|---|---|
| Subscription (per outlet, monthly/annual) | Draft tiers only | Confirm tiers, prices, billing provider |
| One-time onboarding / setup / training | Draft fee table only | Confirm |
| Hardware resale (certified printers, mini-PC) | Draft recommendation only | Confirm whether the company resells hardware at all |
| Custom development (fixed price or T&M) | None | Confirm pricing model (see Document 05) |
| Annual maintenance (AMC) / support plans | None | Confirm |

> **Payments regulatory position (from the draft mapping):** money flows directly from the diner to the restaurant's own PhonePe merchant account; the company never holds funds. The draft recommends staying that way to remain outside the RBI Payment Aggregator framework. ⚖ Legal review required before any change.

## 4. Product portfolio — Zen OS

| Component | Folder | Purpose | Technology |
|---|---|---|---|
| Backend (the only one) | `restaurant-server/` | REST + Socket.IO API, all business rules, background ticks | Node 22, Express 5, Mongoose 9, Socket.IO 4 |
| Admin / POS console | `admin/` | Menu, orders, billing, tables, inventory, employees, coupons, insights, settings | React 19, Vite 8, PWA |
| Customer ordering | `customer/` | QR/table and online ordering, payments, tracking | React 18, Vite 5, PWA |
| Waiter app | `waiter/` | Floor operations, orders, bills | React 18, Vite 5, PWA |
| Kitchen display | `kitchen/` | Live KOT board, alert sound, PII-stripped feed | React 18, Vite 5, PWA |
| Delivery rider app | `delivery-app/` | Rider jobs, OTP drop, COD custody | React Native 0.77 |
| Print bridge | `print-service/` | On-premises Windows service printing KOTs/bills (LAN, USB, driverless USB) | Node CLI packaged as `.exe` |
| Offline Edition | `restaurant-server/local/`, `docs/offline-edition/` | Restaurant PC runs as sole writer with local MongoDB | Partially built (phases O1–O2) |

Data: one MongoDB database per deployment (Atlas in cloud mode). Integrations: Firebase Auth/FCM, PhonePe PG, Twilio/MSG91, Cloudinary, Google APIs, Tesseract OCR. Full detail: [`docs/system-design/`](../../../docs/system-design/00-executive-summary.md).

**Key architectural fact for the business:** each deployment serves **one restaurant outlet** (single-tenant, one database). Multi-outlet clients need separate deployments with no consolidated reporting. Sales and pricing must reflect this (Documents 05, 13).

## 5. Current clients

| Client | Evidence | Notes |
|---|---|---|
| Client A — a restaurant/hotel currently deployed (named in `docs/HOTEL_KHOAI_CHANGE_ROUND.md`) | Branding, change round, PhonePe onboarding, print-service releases | Earlier branding in the code ("Ad's Cafe") suggests either a previous client or a rebrand **[MCR]** |
| Others | None found | **[MCR]** Provide a client register (Document 13 §6) |

> Confidentiality: client names appear in internal repository documents. This pack refers to clients by code ("Client A") and expects client-identifying material to stay out of anything shared with contractors (see `docs/developer-collaboration-audit/RISK_REGISTER.md` R24).

## 6. How the company currently works (as evidenced)

| Function | What the repository shows | Status |
|---|---|---|
| Requirements | A product discovery questionnaire with owners/due dates (`discovery/`); a client change tracker kept in an external Claude Doc | Partially Implemented |
| Engineering | Detailed engineering rulebook (`CLAUDE.md`); services-layer architecture; feature branches → `dev` → `main` | Implemented |
| Code review | AI review agents defined in `.claude/agents/` (code-reviewer, qa-tester, regression-tester, security-reviewer, integration-tester, bug-fixer). No pull-request or human-review records | Partially Implemented |
| QA | ~76 backend test files (plain Node + assert), print-service suite, frontend builds as the gate; some failing tests and lint errors on branches | Partially Implemented |
| CI/CD | None in repository | Not Implemented |
| Deployment | Render (backend), Vercel (three frontends), MongoDB Atlas — inferred, not verified; print bridge `.exe` installed on the client PC | Not Verifiable |
| Monitoring / backups | None in repository | Not Implemented / Not Verifiable |
| Security governance | Two security audits; contractor access matrix; IP protection report. Several findings still open | Partially Implemented |
| Client support | In-app Help page with phone/email/WhatsApp and a "send to support" form that creates a `SupportTicket` (status OPEN/RESOLVED). No staff-side ticket console | Partially Implemented |
| Sales, marketing, finance, HR | No evidence in repository | Not Verifiable **[MCR]** |

## 7. Key risks the business should know about

Drawn from existing audits; full lists in `docs/system-design/22-technical-debt-and-risks.md` and `docs/developer-collaboration-audit/RISK_REGISTER.md`.

1. **Credentials and client personal data inside committed zip archives** (printer keys, customer names/phones). Needs key rotation and a decision on history cleanup.
2. **Key-person dependency.** Nearly all code and knowledge sit with one person (bus factor 1).
3. **No CI, no monitoring, unknown backups.** Production state and recoverability cannot be shown to a client.
4. **No written client agreement, SLA or IP terms in force** (only a draft blueprint).
5. **Repository on a personal GitHub account.** Business IP should sit in an organisation account owned by the LLP.
6. **Entity naming inconsistency** in client-facing apps (§2).

## 8. Open items for management **[MCR]**

| # | Question |
|---|---|
| C-1 | Exact registered details of eZentix Labs LLP; relationship to "CharubalaInc LLP" |
| C-2 | Current team: names, roles, employment type (employee / contractor / partner) |
| C-3 | Service catalogue beyond Zen OS (custom development, web, mobile, consulting?) |
| C-4 | Client list and contract status for each client |
| C-5 | Pricing model and approved price list |
| C-6 | Tools in use: accounting, CRM, project tracker, communication (Slack/WhatsApp/email), HR |
| C-7 | Who owns the hosting, domain, PhonePe, Firebase and GitHub accounts used for each client |
