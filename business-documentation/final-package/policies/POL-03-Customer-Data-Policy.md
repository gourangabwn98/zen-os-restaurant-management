# POL-03 — Customer Data Policy

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**
>
> **LEGAL REVIEW REQUIRED [LGR]**

| Field | Value |
|---|---|
| Document ID | EZL-POL-03 |
| Document title | POL-03 — Customer Data Policy |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner |
| Reviewer | Managing Partner |
| Approver | Designated Partners [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

## 1. Purpose

Define how customer and end-user personal data is handled.

## 2. Applies to

All personal data processed in Zen OS deployments and in company records.

## 3. Policy statements

### Roles

- Expected position, for counsel to confirm: the restaurant client is the Data Fiduciary for diner and restaurant-staff data; eZentix Labs LLP acts as its Data Processor under a data-processing agreement [LGR].

### Data in Zen OS (from code)

- Diner name and phone on orders; delivery addresses; staff phone, address, photo and HR details; attendance history.
- Card data is not stored: online card/UPI entry happens on the payment provider's hosted page.

### Handling rules

- Use personal data only to provide the contracted service.
- Never use real customer data in demos, screenshots, tests or contractor environments — synthetic data only.
- Never copy client data to personal devices or chats.
- Kitchen users must not receive diner contact or payment data (product rule).
- Production data access requires a ticket and Technical Lead authorisation.

### Retention and deletion

- Retention periods and deletion at contract end follow the approved retention policy [MCR/LGR: MDR-16].

### Known exposure (historical)

- Customer name/phone fields were found in a committed archive in the Zen OS repository (Phase 2 SR-01). See [MGT-10 Incident Status Report](../management/MGT-10-Incident-Status-Report-INC-2026-001.md).

## 4. Items requiring decision before approval

- Hosting region for personal data [NVE]
- Retention periods [LGR]
- Sub-processor list approval [MCR]

## 5. Exceptions

Any exception requires written approval by the policy approver and is recorded with its reason and expiry date.

## 6. Compliance

Breaches are handled proportionately under the Code of Conduct; deliberate leaks of code, credentials or client data are treated as gross misconduct [LGR: disciplinary procedure].

## 7. Related procedures

- [SOP-21 Security Incident](../sops/SOP-21-Security-Incident.md)
- [SOP-23 Customer Offboarding](../sops/SOP-23-Customer-Offboarding.md)
