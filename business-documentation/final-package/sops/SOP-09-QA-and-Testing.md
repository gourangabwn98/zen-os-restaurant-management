# SOP-09 — QA and Testing SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-09 |
| Document title | SOP-09 — QA and Testing SOP |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | QA Engineer (interim: reviewer other than the author, plus Technical Lead) |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| SOP ID | SOP-09 |

## 1. Purpose

Verify that software meets acceptance criteria and that critical workflows still work.

## 2. Scope

Every release candidate.

## 3. Responsible role

| | |
|---|---|
| Responsible | QA Engineer (interim: reviewer other than the author, plus Technical Lead) |
| Supporting | Developer; Project Manager |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- Release candidate
- Acceptance criteria
- [TPL-11 QA Test Case](../templates/TPL-11-QA-Test-Case.md)

## 5. Step-by-step procedure

1. Write or update test cases ([TPL-11 QA Test Case](../templates/TPL-11-QA-Test-Case.md)) linked to requirement IDs.
2. Confirm the automated gate is green.
3. Run functional tests with synthetic data.
4. Run regression on critical flows: QR order → accept → kitchen; waiter order → ready → served → settled; edit after kitchen (change slip); payments (cash, UPI manual verify, split, gateway success/failure/pending/duplicate); pay-first visibility; coupons; print reconnect without duplicates; role limits (chef transitions); kitchen privacy (no customer phone/payment data); menu schedules; duty status; languages and themes.
5. Log defects with severity Critical/High/Medium/Low, steps, expected/actual, evidence (synthetic data only).
6. Re-test fixes; issue the QA report with a recommendation.

## 6. Approval requirements

- QA sign-off ([MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md), A-05). A Critical or High defect blocks release unless the Technical Lead accepts the risk in writing.

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- QA report
- Defect log

## 8. Records to maintain

- Test cases and results
- QA report
- Risk acceptances

## 9. Exceptions

- Payment tests only in the provider's sandbox; never against a live client account.

## 10. Escalation process

QA → Technical Lead → Managing Partner.

## 11. Completion checklist

- [ ] Test cases linked
- [ ] Gate green
- [ ] Functional tests run
- [ ] Regression run
- [ ] Defects logged
- [ ] Report issued

## 12. Related documents

- [SOP-10 Release Management](../sops/SOP-10-Release-Management.md)
- [TPL-11 QA Test Case](../templates/TPL-11-QA-Test-Case.md)
- [TPL-12 UAT Sign-off](../templates/TPL-12-UAT-Sign-off.md)
