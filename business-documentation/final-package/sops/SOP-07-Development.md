# SOP-07 — Development SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-07 |
| Document title | SOP-07 — Development SOP |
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
| SOP ID | SOP-07 |

## 1. Purpose

Build and change Zen OS and client software safely, following the repository's engineering rules.

## 2. Scope

All code in the Zen OS repository and any client project repository.

## 3. Responsible role

| | |
|---|---|
| Responsible | Technical Lead |
| Supporting | Developer |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- Approved task with requirement ID and acceptance criteria
- `CLAUDE.md` engineering rules (authoritative)
- Phase 1 Developer SOP (archive) for detail

## 5. Step-by-step procedure

1. Branch from `dev`: `feature/<ticket>-<short-name>`.
2. Read the protected files fully before changing them: order state machine, order service, socket rooms, inventory service, print queue.
3. Implement following `CLAUDE.md`: single backend and database; server-authoritative price/status/payment/role/stock; canonical enums (never hardcoded strings); atomic idempotent writes.
4. Add or update tests; run the local quality gate (backend tests, print-service tests if touched, frontend builds, admin lint and i18n check).
5. Never commit secrets, `.env` files, keystores, client data or release bundles (`.zip`, `.exe`).
6. Open a pull request ([SOP-08 Code Review](../sops/SOP-08-Code-Review.md)).
7. After merge, verify on the agreed environment and update the tracker and documentation.

## 6. Approval requirements

- Development completion: Technical Lead ([MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md), A-04).

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Reviewed, merged change with tests

## 8. Records to maintain

- Pull request
- Commit history
- Updated documentation

## 9. Exceptions

- Emergency hotfix: branch from `main` as `hotfix/<ticket>`; review may follow deployment, within a retrospective window [MCR].

## 10. Escalation process

Developer → Technical Lead → Managing Partner (scope/schedule impact).

## 11. Completion checklist

- [ ] Task has requirement ID
- [ ] Protected files read
- [ ] Tests added and gate green
- [ ] No secrets or client data committed
- [ ] PR opened
- [ ] Docs updated

## 12. Related documents

- [SOP-08 Code Review](../sops/SOP-08-Code-Review.md)
- [SOP-09 QA and Testing](../sops/SOP-09-QA-and-Testing.md)
- [POL-07 Repository Management Policy](../policies/POL-07-Repository-Management-Policy.md)
