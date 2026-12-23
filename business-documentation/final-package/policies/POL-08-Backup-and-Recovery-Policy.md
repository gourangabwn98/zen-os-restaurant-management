# POL-08 — Backup and Recovery Policy

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-POL-08 |
| Document title | POL-08 — Backup and Recovery Policy |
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

Make sure data can be recovered.

## 2. Applies to

Cloud and on-premises Zen OS databases and company records.

## 3. Policy statements

### Requirements

- Automated backups at an approved frequency and retention [MCR: MDR-12].
- Backup confirmed before every production deployment or remediation.
- Restore tested at an approved cadence [MCR] and recorded.
- Backups access-controlled.

### Current status

- Cloud backup configuration is not verifiable from the repository [NVE]. Offline Edition backups are manual (documented in the repository's offline-edition guide).

## 4. Items requiring decision before approval

- Recovery point and recovery time objectives; retention; restore-test cadence. [MCR]

## 5. Exceptions

Any exception requires written approval by the policy approver and is recorded with its reason and expiry date.

## 6. Compliance

Breaches are handled proportionately under the Code of Conduct; deliberate leaks of code, credentials or client data are treated as gross misconduct [LGR: disciplinary procedure].

## 7. Related procedures

- [SOP-22 Backup and Recovery](../sops/SOP-22-Backup-and-Recovery.md)
