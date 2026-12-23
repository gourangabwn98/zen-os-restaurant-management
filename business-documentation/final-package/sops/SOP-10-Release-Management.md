# SOP-10 — Release Management SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-10 |
| Document title | SOP-10 — Release Management SOP |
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
| SOP ID | SOP-10 |

## 1. Purpose

Package, approve and communicate each release so that what is deployed is known and reversible.

## 2. Scope

All production releases of Zen OS components and client projects.

## 3. Responsible role

| | |
|---|---|
| Responsible | Technical Lead |
| Supporting | QA Engineer; Project Manager |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- QA report
- UAT sign-off (client releases)
- [TPL-13 Release Approval](../templates/TPL-13-Release-Approval.md)

## 5. Step-by-step procedure

1. Confirm QA sign-off and, for client-requested changes, UAT sign-off ([TPL-12 UAT Sign-off](../templates/TPL-12-UAT-Sign-off.md)).
2. Prepare release notes: changes, verification, client actions, known issues.
3. Write the rollback plan.
4. Complete [TPL-13 Release Approval](../templates/TPL-13-Release-Approval.md) and obtain approval (A-06).
5. Tag the release on `main` (`vYYYY.MM.DD-n`) and record the commit in the release log. (No tags exist today — VG-30.)
6. Schedule deployment outside client service hours; send maintenance notice if downtime is expected [MCR: notice period].
7. Deploy via [SOP-11 Production Deployment](../sops/SOP-11-Production-Deployment.md); send release notes.

## 6. Approval requirements

- Production release: Technical Lead, co-signed by the Managing Partner while one person is both author and lead (A-06).

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Approved, tagged release
- Release notes

## 8. Records to maintain

- Release log
- Release approval form

## 9. Exceptions

- Emergency security fix: release approval may be retrospective [MCR window].

## 10. Escalation process

Technical Lead → Managing Partner.

## 11. Completion checklist

- [ ] QA signed
- [ ] UAT signed (if applicable)
- [ ] Notes written
- [ ] Rollback plan
- [ ] Approval recorded
- [ ] Tag and release log

## 12. Related documents

- [SOP-11 Production Deployment](../sops/SOP-11-Production-Deployment.md)
- [TPL-13 Release Approval](../templates/TPL-13-Release-Approval.md)
- [TPL-14 Deployment Checklist](../templates/TPL-14-Deployment-Checklist.md)
