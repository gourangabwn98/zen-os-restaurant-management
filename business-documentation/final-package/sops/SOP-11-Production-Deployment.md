# SOP-11 — Production Deployment SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-11 |
| Document title | SOP-11 — Production Deployment SOP |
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
| SOP ID | SOP-11 |

## 1. Purpose

Deploy approved releases to production safely and verify them.

## 2. Scope

Backend, web apps, print-service packages, mobile builds and database scripts.

## 3. Responsible role

| | |
|---|---|
| Responsible | Technical Lead |
| Supporting | Developer; Customer Support |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- Approved release
- [TPL-14 Deployment Checklist](../templates/TPL-14-Deployment-Checklist.md)
- Backup confirmation

## 5. Step-by-step procedure

1. Confirm a recent, verified database backup exists ([SOP-22 Backup and Recovery](../sops/SOP-22-Backup-and-Recovery.md)).
2. Deploy the backend; check `/api/health`.
3. Run any data script as a dry run, then apply.
4. Deploy the web apps; bump the PWA cache version where the service worker changed.
5. On-premises print-service packages: build from a tagged clean checkout; confirm the package contains no `.env`, keys or `data/` folder; each outlet gets its own printer-device key entered on site.
6. Verify using the approved smoke-test method [MCR: MDR-24]. Do not place real orders that deduct stock or count as revenue without client consent.
7. Monitor after deployment [MCR: duration]; roll back if verification fails.
8. Update the release log; notify the client.

## 6. Approval requirements

- Deploy only an approved release (A-06). Production data scripts: Technical Lead after backup.

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Deployed release
- Completed deployment checklist

## 8. Records to maintain

- Deployment checklist
- Release log
- Rollback record (if any)

## 9. Exceptions

- Hosting providers are inferred, not verified [NVE]; record actual hosting per component in the hosting register.

## 10. Escalation process

Technical Lead → Managing Partner (client-impacting failure) → client notice via Customer Support.

## 11. Completion checklist

- [ ] Backup confirmed
- [ ] Backend healthy
- [ ] Scripts dry-run first
- [ ] Apps deployed
- [ ] Packages free of secrets
- [ ] Verification done
- [ ] Log and client notice

## 12. Related documents

- [SOP-10 Release Management](../sops/SOP-10-Release-Management.md)
- [SOP-22 Backup and Recovery](../sops/SOP-22-Backup-and-Recovery.md)
- [TPL-14 Deployment Checklist](../templates/TPL-14-Deployment-Checklist.md)
