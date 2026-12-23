# SOP-08 — Code Review SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-08 |
| Document title | SOP-08 — Code Review SOP |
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
| SOP ID | SOP-08 |

## 1. Purpose

Catch defects and rule violations before code is merged.

## 2. Scope

Every pull request to `dev` or `main`.

## 3. Responsible role

| | |
|---|---|
| Responsible | Technical Lead |
| Supporting | Developer (reviewer other than the author) |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- Pull request with description, linked task and quality-gate summary

## 5. Step-by-step procedure

1. Confirm the PR links a task/requirement ID and the quality gate is green.
2. Review correctness and `CLAUDE.md` compliance: enums, server authority, idempotency, socket room rules (no chef in staff room; kitchen payloads PII-stripped), payment verification rule.
3. Check for secrets, client data, binary bundles, new dependencies (justification, licence, audit).
4. Check i18n strings and any data-migration script (idempotent, with dry run).
5. Request changes or approve; record the decision in the PR.
6. Changes to orders, pricing, payments, inventory, sockets, auth or printing require Technical Lead review.

## 6. Approval requirements

- Approval by a reviewer who is not the author; Technical Lead for critical areas. While only one developer exists, record a self-review plus AI-assisted review and obtain Managing Partner co-sign for production releases (interim rule).

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Approved or rejected PR with comments

## 8. Records to maintain

- PR review history

## 9. Exceptions

- Emergency hotfix may be reviewed after deployment within the retrospective window [MCR].

## 10. Escalation process

Reviewer → Technical Lead → Managing Partner (disagreement affecting a client).

## 11. Completion checklist

- [ ] Task linked
- [ ] Gate green
- [ ] Rules checked
- [ ] No secrets/data/binaries
- [ ] Dependencies reviewed
- [ ] Decision recorded

## 12. Related documents

- [SOP-07 Development](../sops/SOP-07-Development.md)
- [POL-07 Repository Management Policy](../policies/POL-07-Repository-Management-Policy.md)
