# SOP-03 — Requirement Collection SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-03 |
| Document title | SOP-03 — Requirement Collection SOP |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Project Manager (business-analysis function) |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| SOP ID | SOP-03 |

## 1. Purpose

Turn client needs into a signed, testable Customer Requirement Document (CRD) before any quotation or development.

## 2. Scope

Every new engagement and every significant enhancement.

## 3. Responsible role

| | |
|---|---|
| Responsible | Project Manager (business-analysis function) |
| Supporting | Technical Lead; Sales & Business Development; client decision-maker |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- Qualified lead
- [TPL-02 Customer Requirement Document](../templates/TPL-02-Customer-Requirement-Document.md)
- Zen OS feature-status list

## 5. Step-by-step procedure

1. Hold a discovery meeting; record minutes ([TPL-21 Meeting Minutes](../templates/TPL-21-Meeting-Minutes.md)).
2. Draft the CRD: one requirement per row, ID `AREA-NN`, MoSCoW priority, Given/When/Then acceptance criteria for every Must.
3. Capture non-functional requirements with numbers, or mark them [TBD].
4. List exclusions, assumptions and client dependencies (with owner and date).
5. Technical Lead tags each requirement: Implemented / Configurable / Custom / Not feasible.
6. Share the draft with the client; record comments; issue v1.0.
7. Obtain client signature on v1.0 (A-01). Later changes follow [SOP-15 Change Request](../sops/SOP-15-Change-Request.md).

## 6. Approval requirements

- CRD v1.0: Technical Lead (feasibility) and client signatory, with the Project Manager ([MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md), A-01).

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Signed CRD v1.0

## 8. Records to maintain

- CRD versions
- Discovery minutes
- Feasibility tags

## 9. Exceptions

- A standard Zen OS outlet may use the CRD short form (sections 1–3, 6, 8, 12–14 and the outlet configuration appendix).

## 10. Escalation process

Project Manager → Technical Lead (feasibility) → Managing Partner (scope or commercial conflict).

## 11. Completion checklist

- [ ] Every Must has ID and acceptance criteria
- [ ] NFRs numeric or [TBD]
- [ ] Exclusions written
- [ ] Feasibility tagged
- [ ] Client signed v1.0

## 12. Related documents

- [SOP-04 Quotation Preparation](../sops/SOP-04-Quotation-Preparation.md)
- [SOP-15 Change Request](../sops/SOP-15-Change-Request.md)
- [TPL-02 Customer Requirement Document](../templates/TPL-02-Customer-Requirement-Document.md)
