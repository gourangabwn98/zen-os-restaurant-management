# SOP-19 — Contractor Management SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**
>
> **LEGAL REVIEW REQUIRED [LGR]**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-19 |
| Document title | SOP-19 — Contractor Management SOP |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Technical Lead (technical) / Managing Partner (commercial) |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| SOP ID | SOP-19 |

## 1. Purpose

Engage contractors without exposing core IP, production systems or client data.

## 2. Scope

External developers, designers and consultants.

## 3. Responsible role

| | |
|---|---|
| Responsible | Technical Lead (technical) / Managing Partner (commercial) |
| Supporting | Finance & Administration |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- [TPL-24 Contractor Onboarding Checklist](../templates/TPL-24-Contractor-Onboarding-Checklist.md)
- Contractor legal pack (NDA, services agreement with written IP assignment) [LGR]
- Phase 2 developer-collaboration recommendations (repository docs)

## 5. Step-by-step procedure

1. Verify identity; sign the NDA; share the brief; sign the services agreement with IP assignment, confidentiality, AI-tool and data clauses [LGR] — before any access.
2. Give access only to a contractor-specific repository and written contracts/specifications; no access to the core Zen OS repository or production.
3. Use staging and synthetic data only (staging must exist first — VG-34).
4. Review every contribution by pull request; pay against accepted milestones.
5. Offboard via [TPL-25 Exit Checklist](../templates/TPL-25-Exit-Checklist.md): remove access, rotate any issued credentials, obtain return/deletion and IP confirmation before final payment.

## 6. Approval requirements

- Engagement: Designated Partners (A-16) after MDR-17. Access: Technical Lead (A-14).

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Signed agreements
- Scoped access
- Accepted deliverables

## 8. Records to maintain

- Contractor file
- Access register
- Milestone acceptances

## 9. Exceptions

- None: no contractor starts before the legal pack is signed.

## 10. Escalation process

Technical Lead → Managing Partner.

## 11. Completion checklist

- [ ] Identity verified
- [ ] NDA and agreement signed
- [ ] Scoped repo only
- [ ] No production access
- [ ] Milestones accepted
- [ ] Offboarded with confirmations

## 12. Related documents

- [POL-12 Employee and Contractor Confidentiality](../policies/POL-12-Employee-and-Contractor-Confidentiality.md)
- [POL-13 Intellectual Property and Ownership](../policies/POL-13-Intellectual-Property-and-Ownership.md)
- [TPL-24 Contractor Onboarding Checklist](../templates/TPL-24-Contractor-Onboarding-Checklist.md)
- [TPL-25 Exit Checklist](../templates/TPL-25-Exit-Checklist.md)
