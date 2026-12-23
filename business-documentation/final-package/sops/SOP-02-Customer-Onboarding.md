# SOP-02 — Customer Onboarding SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-02 |
| Document title | SOP-02 — Customer Onboarding SOP |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Project Manager |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| SOP ID | SOP-02 |

## 1. Purpose

Bring a contracted client live on Zen OS (or a custom project) in a controlled, documented way.

## 2. Scope

From signed agreement and advance payment to go-live and the end of the hypercare period [MCR: duration].

## 3. Responsible role

| | |
|---|---|
| Responsible | Project Manager |
| Supporting | Technical Lead; Customer Support; Finance & Administration |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- Signed agreement ([SOP-05 Agreement Approval](../sops/SOP-05-Agreement-Approval.md))
- Advance payment confirmation (Finance)
- Baselined Customer Requirement Document
- [TPL-07 Client Onboarding Form](../templates/TPL-07-Client-Onboarding-Form.md)

## 5. Step-by-step procedure

1. Confirm the agreement is signed and the advance is received. No account creation or data collection before this.
2. Create the project ID (`PRJ-<YYYY>-<NNN>`) and project folder; hold the kickoff meeting ([TPL-21 Meeting Minutes](../templates/TPL-21-Meeting-Minutes.md)).
3. Collect client data with [TPL-07 Client Onboarding Form](../templates/TPL-07-Client-Onboarding-Form.md): legal name, GSTIN, logo, menu, tables, staff list, printers, payment mode.
4. Record who owns each account (hosting, domain, payment-provider merchant account in the client's name, app-store accounts).
5. Technical Lead provisions the deployment and configures the restaurant profile (see the Zen OS Configuration Guide).
6. Load the menu and tables; generate and test every table QR code.
7. Create staff accounts in Admin → Employees (admin creates; no public staff sign-up exists).
8. Install the print service on the client's Windows PC and register a new printer-device key for that PC only; print a test KOT and bill on every printer.
9. If online payments are wanted: the client applies for the payment gateway and completes KYC; test in the provider's sandbox before production keys.
10. Train staff ([SOP-12 Client Training](../sops/SOP-12-Client-Training.md)).
11. Go-live after UAT sign-off; run hypercare; then hand over ([TPL-16 Handover Document](../templates/TPL-16-Handover-Document.md)).

## 6. Approval requirements

- Go-live: Technical Lead after UAT sign-off ([MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md), A-06/A-07).
- Handover: client signatory and Project Manager (A-08).

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Live, configured deployment
- Completed onboarding form
- Signed handover document

## 8. Records to maintain

- Onboarding form
- Account-ownership register
- Printer-device key register (key names only, never values)
- Training attendance

## 9. Exceptions

- A pilot without a signed agreement requires written Managing Partner approval and a dated plan to sign [LGR].

## 10. Escalation process

Project Manager → Technical Lead (technical blockers) → Managing Partner (client dependencies overdue, commercial issues).

## 11. Completion checklist

- [ ] Agreement and advance confirmed
- [ ] Account ownership recorded
- [ ] Profile, menu, tables configured
- [ ] QR codes tested
- [ ] Staff accounts created
- [ ] Printers tested
- [ ] Payments tested in sandbox (if used)
- [ ] Training done
- [ ] UAT signed
- [ ] Handover signed

## 12. Related documents

- [SOP-05 Agreement Approval](../sops/SOP-05-Agreement-Approval.md)
- [SOP-12 Client Training](../sops/SOP-12-Client-Training.md)
- [TPL-07 Client Onboarding Form](../templates/TPL-07-Client-Onboarding-Form.md)
- [TPL-16 Handover Document](../templates/TPL-16-Handover-Document.md)
