# SOP-22 — Backup and Recovery SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-22 |
| Document title | SOP-22 — Backup and Recovery SOP |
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
| SOP ID | SOP-22 |

## 1. Purpose

Ensure client and company data can be restored after loss, error or incident.

## 2. Scope

Cloud databases, on-premises Offline Edition databases (where installed), configuration and documentation.

## 3. Responsible role

| | |
|---|---|
| Responsible | Technical Lead |
| Supporting | Managing Partner |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- [POL-08 Backup and Recovery Policy](../policies/POL-08-Backup-and-Recovery-Policy.md)
- Backup policy decisions [MCR: MDR-12]

## 5. Step-by-step procedure

1. Record what is backed up, where, how often and for how long (backup register). Current cloud backup configuration is unknown [NVE] — confirm first.
2. Confirm a recent successful backup before every production deployment or remediation.
3. Perform a restore test at the approved cadence [MCR] into a non-production environment; record time taken and data verified.
4. Protect backups (access control, encryption where available).
5. On data loss: open a support or incident record; agree the restore point with the client; restore; verify; record.

## 6. Approval requirements

- Restore into production: Technical Lead with client agreement; Managing Partner informed.

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Backup register
- Restore-test records

## 8. Records to maintain

- Backup register
- Restore tests
- Restore events

## 9. Exceptions

- Restoring a local Offline Edition database can rewind order counters (documented in the offline-edition setup guide); follow that guide.

## 10. Escalation process

Technical Lead → Managing Partner.

## 11. Completion checklist

- [ ] Backup register current
- [ ] Pre-deployment backup confirmed
- [ ] Restore test recorded
- [ ] Backups access-controlled

## 12. Related documents

- [POL-08 Backup and Recovery Policy](../policies/POL-08-Backup-and-Recovery-Policy.md)
- [SOP-11 Production Deployment](../sops/SOP-11-Production-Deployment.md)
