# POL-04 — Information Security Policy

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-POL-04 |
| Document title | POL-04 — Information Security Policy |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Technical Lead |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

## 1. Purpose

Protect eZentix Labs LLP and client information.

## 2. Applies to

All company systems, devices, code and data.

## 3. Policy statements

### Classification

- Public · Internal · Confidential (code, pricing, contracts, audits) · Restricted (secrets, incident records, security plans).

### Principles

- Least privilege; company-owned accounts; no secrets in code; verified before production; client data used only for that client.

### Devices

- Full-disk encryption, automatic screen lock [MCR: timeout], OS and browser updates.

### Product security baseline (open items from audits)

- Remove legacy socket events that send order data to unauthenticated connections (SR-02).
- Remove the unauthenticated WhatsApp test route (SR-03).
- Apply the inactive-staff check to sockets in cloud mode; plan token revocation (VG-07).
- Add security headers, rate limiting and a CORS allow-list (VG-08).
- Patch critical/high dependency advisories (VG-09).

### Reviews

- Security review of every change to auth, roles, sockets, payments or uploads.
- Monthly security-findings review; full audit at least annually [MCR].

## 4. Items requiring decision before approval

- Screen-lock timeout, review cadence, audit frequency. [MCR]

## 5. Exceptions

Any exception requires written approval by the policy approver and is recorded with its reason and expiry date.

## 6. Compliance

Breaches are handled proportionately under the Code of Conduct; deliberate leaks of code, credentials or client data are treated as gross misconduct [LGR: disciplinary procedure].

## 7. Related procedures

- [SOP-20 Access Management](../sops/SOP-20-Access-Management.md)
- [SOP-21 Security Incident](../sops/SOP-21-Security-Incident.md)
