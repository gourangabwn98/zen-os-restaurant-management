# SOP-20 — Access Management SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-20 |
| Document title | SOP-20 — Access Management SOP |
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
| SOP ID | SOP-20 |

## 1. Purpose

Grant, review and remove access to company systems under least privilege.

## 2. Scope

GitHub, hosting, database, authentication, messaging, payment, domain, email, password manager, client deployments.

## 3. Responsible role

| | |
|---|---|
| Responsible | Technical Lead |
| Supporting | Managing Partner (break-glass holder); Finance & Administration |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- Access request with role and justification
- [POL-06 Access Control Policy](../policies/POL-06-Access-Control-Policy.md)
- Access register

## 5. Step-by-step procedure

1. Receive a written request naming the person, system, level and reason.
2. Check the role needs it (least privilege). Production and privileged access needs Managing Partner co-approval (A-14).
3. Grant named, individual access with 2FA; never share accounts.
4. Record in the access register (person, system, level, granted by, date, review date).
5. Review all access quarterly [MCR cadence]; remove unused access.
6. On role change or exit: remove access the same day; rotate shared secrets the person could see.

## 6. Approval requirements

- Standard access: Technical Lead. Production/privileged: Technical Lead and Managing Partner (A-14).

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Access granted or removed and recorded

## 8. Records to maintain

- Access register
- Review records

## 9. Exceptions

- Emergency access during an incident: grant, record and review within one business day [MCR].

## 10. Escalation process

Technical Lead → Managing Partner.

## 11. Completion checklist

- [ ] Request written
- [ ] Least privilege checked
- [ ] Approval recorded
- [ ] 2FA on
- [ ] Register updated
- [ ] Review date set

## 12. Related documents

- [POL-05 Password and Credential Policy](../policies/POL-05-Password-and-Credential-Policy.md)
- [POL-06 Access Control Policy](../policies/POL-06-Access-Control-Policy.md)
- [POL-07 Repository Management Policy](../policies/POL-07-Repository-Management-Policy.md)
