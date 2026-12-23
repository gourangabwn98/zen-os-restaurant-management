# SOP-13 — Customer Support SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-13 |
| Document title | SOP-13 — Customer Support SOP |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Customer Support (interim: Technical Lead) |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| SOP ID | SOP-13 |

## 1. Purpose

Receive, prioritise, resolve and record every client support request.

## 2. Scope

All live clients and delivered projects, all channels.

## 3. Responsible role

| | |
|---|---|
| Responsible | Customer Support (interim: Technical Lead) |
| Supporting | Developer; Technical Lead; Project Manager |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- Client contact (phone, WhatsApp, email, in-app form)
- [TPL-17 Support Ticket](../templates/TPL-17-Support-Ticket.md)
- [POL-09 Customer Support Policy](../policies/POL-09-Customer-Support-Policy.md)

## 5. Step-by-step procedure

1. Log every contact in the central support log ([TPL-17 Support Ticket](../templates/TPL-17-Support-Ticket.md)). The in-app form stores tickets only in the client's own database, so it must be copied into the central log (VG-40).
2. Verify the caller is an authorised client contact before any account change.
3. Classify severity SEV-1 to SEV-4 ([POL-09 Customer Support Policy](../policies/POL-09-Customer-Support-Policy.md)).
4. Apply the first-line runbook (Zen OS Support and Troubleshooting Guide).
5. Escalate to a developer when needed; production data access needs a ticket and Technical Lead authorisation.
6. Any suspected security issue → [SOP-21 Security Incident](../sops/SOP-21-Security-Incident.md) the same day.
7. Confirm the fix with the client; close with a root-cause category.

## 6. Approval requirements

- Production configuration or data change: Technical Lead authorisation, recorded on the ticket.

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Resolved ticket
- Knowledge-base entry where useful

## 8. Records to maintain

- Support log
- Monthly support report

## 9. Exceptions

- Never ask for or accept OTPs, PINs or passwords. Never mark an order paid on the client's behalf.

## 10. Escalation process

Support → Developer → Technical Lead → Managing Partner (SEV-1, complaint).

## 11. Completion checklist

- [ ] Logged
- [ ] Caller verified
- [ ] Severity set
- [ ] Escalated if needed
- [ ] Client confirmed
- [ ] Closed with cause

## 12. Related documents

- [POL-09 Customer Support Policy](../policies/POL-09-Customer-Support-Policy.md)
- [SOP-14 Complaint Escalation](../sops/SOP-14-Complaint-Escalation.md)
- [TPL-17 Support Ticket](../templates/TPL-17-Support-Ticket.md)
