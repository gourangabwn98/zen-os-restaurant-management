# TPL-27 — Security Review Checklist

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-TPL-027 |
| Document title | TPL-27 — Security Review Checklist |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| Used by | [SOP-08 Code Review](../sops/SOP-08-Code-Review.md); [SOP-20 Access Management](../sops/SOP-20-Access-Management.md); [SOP-21 Security Incident](../sops/SOP-21-Security-Incident.md) |

> **How to use:** copy this template, replace every `<…>` placeholder or empty cell, and store the completed copy in the relevant project, client or management folder. Leave [TBD] where information is not yet available; never invent values.

| Field | Value |
|---|---|
| Change / system reviewed |  |
| Reviewer |  |
| Date |  |

- [ ] No secrets, .env, keys, keystores or release bundles committed
- [ ] No client personal data in code, fixtures, logs or screenshots
- [ ] Authentication and role checks enforced server-side
- [ ] No order/payment/personal data emitted to unauthenticated socket rooms; kitchen payloads PII-stripped
- [ ] Payment status changed only on verified gateway result or authorised staff action
- [ ] New routes require authentication unless explicitly public and reviewed
- [ ] Inputs validated; server-authoritative fields not taken from the client
- [ ] Dependencies reviewed (licence, audit)
- [ ] Access changes recorded
- [ ] Repository visibility unchanged / private

## Findings

| Finding | Severity | Action | Owner |
|---|---|---|---|
|  |  |  |  |
|  |  |  |  |
