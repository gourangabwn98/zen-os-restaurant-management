# MGT-04 — Approval Authority Matrix

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-MGT-04 |
| Document title | Approval Authority Matrix |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Reviewer | Finance & Administration; Technical Lead |
| Approver | Designated Partners [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | Annually, and when limits change |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| Supersedes | `phase-2/08-approval-and-document-control.md` §3 (A-01 to A-11 unchanged; A-12 to A-17 added) |

## 1. Rules

1. Approvals are written and kept with the item; verbal approvals are confirmed in writing [MCR: timeframe].
2. The preparer is never the sole approver of their own item.
3. Monetary limits marked [MCR] do not apply until management sets them; until then the Managing Partner approves every financial item.
4. Items with legal terms need counsel review before the business approver signs [LGR].
5. An approval is valid only for the version it names.

## 2. Matrix

| Ref | Item | Prepared by | Reviewed by | Approver | Limit / condition | Evidence | Used in |
|---|---|---|---|---|---|---|---|
| A-01 | Customer requirements (CRD) | Project Manager | Technical Lead | Client signatory + Project Manager | No quote or development before approval | Signed CRD | SOP-03 |
| A-02 | Quotation | Sales & BD | Finance; Technical Lead | Managing Partner | [MCR] value limits | Costing sheet; signed estimate | SOP-04 |
| A-03 | Scope change | Project Manager | Technical Lead | Client + Managing Partner (if price/date change) | Work starts after client written approval | CR form | SOP-15 |
| A-04 | Development completion | Developer | Reviewer (not author) | Technical Lead | Tests green | Merged PR | SOP-07, SOP-08 |
| A-05 | QA sign-off | QA Engineer | Technical Lead | QA Engineer (TL accepts residual risk in writing) | Critical/High defects block | QA report | SOP-09 |
| A-06 | Production release | Developer | QA Engineer | Technical Lead (+ Managing Partner co-sign while one person is author and lead) | Backup confirmed; outside service hours | Release approval | SOP-10, SOP-11 |
| A-07 | Client acceptance | Project Manager | Client testers | Client signatory | — | UAT sign-off | SOP-09 |
| A-08 | Handover | Project Manager | Technical Lead | Client signatory + Project Manager | No credential values in document | Handover document | SOP-02 |
| A-09 | Invoice | Finance | Project Manager | Managing Partner | [MCR] threshold; GST per CA [LGR] | Invoice checklist | SOP-16 |
| A-10 | Refunds and discounts | Finance / Sales & BD | Project Manager | Sales & BD within Sales limit [MCR %]; Managing Partner above it and for every refund; Designated Partners below margin floor [MCR %] | — | Refund request / approval | SOP-17, POL-11 |
| A-11 | Security incident actions | Incident Lead | Technical Lead; counsel [LGR] | Managing Partner (client-impacting containment, every external message, closure) | No external message without approval | Incident record | SOP-21 |
| A-12 | Client agreement signature | Sales & BD | Counsel [LGR]; Finance | Managing Partner / Designated Partner | Counsel-approved template | Agreement review checklist | SOP-05 |
| A-13 | Expense | Requester | Finance | Managing Partner | [MCR] thresholds | Receipt / quote | Finance |
| A-14 | Production or privileged access | Requester | Technical Lead | Technical Lead + Managing Partner | Named individual, 2FA | Access register | SOP-20 |
| A-15 | Document / policy approval | Document owner | Reviewer per header | Managing Partner (procedures); Designated Partners (policies with legal or financial effect) | Legal items need counsel [LGR] | Document approval form | SOP-24 |
| A-16 | Hiring and contractor engagement | Managing Partner | Technical Lead | Designated Partners | Legal pack signed before access [LGR] | Signed agreements | SOP-18, SOP-19 |
| A-17 | Client offboarding and data deletion | Project Manager | Technical Lead | Managing Partner | Only after written export confirmation and retention check [LGR] | Offboarding records | SOP-23 |
