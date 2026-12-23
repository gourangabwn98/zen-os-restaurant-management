# SOP-21 — Security Incident SOP

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-SOP-21 |
| Document title | SOP-21 — Security Incident SOP |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Incident Lead (default: Technical Lead [MCR]) |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| SOP ID | SOP-21 |

## 1. Purpose

Respond to security events consistently: preserve evidence, contain, assess, communicate only with approval, and close with verification.

## 2. Scope

Any suspected exposure, compromise or misuse of credentials, systems or data.

## 3. Responsible role

| | |
|---|---|
| Responsible | Incident Lead (default: Technical Lead [MCR]) |
| Supporting | Managing Partner (decision authority); external counsel [LGR] |

Role staffing is not yet confirmed [MCR]; see [MGT-01 Final RACI Matrix](../management/MGT-01-Final-RACI-Matrix.md).

## 4. Required inputs

- [TPL-18 Incident Report](../templates/TPL-18-Incident-Report.md)
- [POL-15 Incident Response Policy](../policies/POL-15-Incident-Response-Policy.md)
- Phase 2 incident response checklist (phase-2/04)

## 5. Step-by-step procedure

1. Open an incident record (`INC-<YYYY>-<NNN>`); set severity SEV-1 to SEV-4; inform the Managing Partner.
2. Preserve evidence before changes: commits, file paths, dates, visibility and traffic data, logs. Never copy secrets or personal data into the record.
3. Contain: restrict access, disable vulnerable routes or features, revoke exposed credentials.
4. Rotate credentials in a planned window; verify old credentials are rejected.
5. Review access across all systems.
6. Assess impact: exposure only / suspected breach / confirmed breach, with counsel for personal data [LGR].
7. Draft any external communication; counsel review [LGR]; Managing Partner approval before sending.
8. Verify every action with evidence; hold a post-incident review; obtain closure approval.

## 6. Approval requirements

- Managing Partner for client-impacting containment, every external message and closure (A-11).

Authority references: [MGT-04 Approval Authority Matrix](../management/MGT-04-Approval-Authority-Matrix.md).

## 7. Expected outputs

- Incident record
- Verified containment
- Closure approval

## 8. Records to maintain

- Incident register (restricted)
- Evidence log
- Counsel advice
- Communications log

## 9. Exceptions

- Immediate containment to stop active misuse may precede full evidence capture with Managing Partner approval.

## 10. Escalation process

Anyone → Incident Lead → Managing Partner immediately for SEV-1/SEV-2.

## 11. Completion checklist

- [ ] Record opened
- [ ] Evidence preserved
- [ ] Contained
- [ ] Credentials rotated and verified
- [ ] Access reviewed
- [ ] Impact assessed with counsel
- [ ] Communications approved
- [ ] Closure approved

## 12. Related documents

- [POL-15 Incident Response Policy](../policies/POL-15-Incident-Response-Policy.md)
- [TPL-18 Incident Report](../templates/TPL-18-Incident-Report.md)
- [MGT-10 Incident Status Report](../management/MGT-10-Incident-Status-Report-INC-2026-001.md)
