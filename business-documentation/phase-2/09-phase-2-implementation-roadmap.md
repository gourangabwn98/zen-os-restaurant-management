# 09 — Phase 2 Implementation Roadmap

| Field | Value |
|---|---|
| Document ID | EZL-P2-09 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Reviewer | Technical Lead |
| Approver | Designated Partners |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | Monthly |
| Classification | Confidential |
| Status | Draft — planning targets, not commitments |
| Supersedes | Phase 1 `gap-analysis/IMPROVEMENT-ROADMAP.md` (on approval) |

## 1. How to read

- Priorities follow the Phase 2 brief: **Priority 0** immediate risk review · **Priority 1** business foundation · **Priority 2** operational maturity · **Priority 3** growth readiness.
- **Effort** is given only where it can reasonably be assessed from the code. Otherwise it reads "Not assessable" (it depends on decisions, people or third parties). Estimates are working effort, not elapsed time, and exclude waiting for clients, counsel or providers.
- **Nothing here has started.** No item is marked complete.
- Gap IDs (VG-xx) refer to [02](02-validated-gap-register.md); decision IDs (MDR-xx) refer to [05](05-management-decision-register.md); risk IDs (SR-xx) refer to [03](03-security-remediation-plan.md).

```mermaid
flowchart LR
    P0["Priority 0 - Immediate risk review"] --> P1["Priority 1 - Business foundation"]
    P1 --> P2["Priority 2 - Operational maturity"]
    P2 --> P3["Priority 3 - Growth readiness"]
```

Planning targets: Priority 0 within about 2 weeks of approval; Priority 1 by day 30; Priority 2 by day 90; Priority 3 within 4–12 months **[MCR]**.

## 2. Priority 0 — Immediate risk review

| ID | Action | Closes | Dependency | Owner role | Estimated effort | Completion evidence | Risk if delayed |
|---|---|---|---|---|---|---|---|
| RM-0.1 | Decide repository visibility; capture visibility and traffic evidence first; review collaborators | VG-01, SR-06, MDR-23 | None | Managing Partner | Decision: hours. Evidence capture: ~1 hour | Decision record; evidence file; visibility setting screenshot | Continued public exposure of credentials, customer data, security findings and IP |
| RM-0.2 | Revoke and reissue both printer-device keys; install new keys on site; confirm old keys rejected | VG-02, SR-01 | RM-0.6 (backup check); client scheduling | Technical Lead | ~0.5 day plus site visit or remote session | Old keys rejected; key register updated (names only) | Key holders can join the printer channel and receive order payloads |
| RM-0.3 | Personal-data exposure assessment with counsel | VG-03, SR-01 | RM-0.1 evidence | Managing Partner (+ counsel) **[LGR]** | Not assessable (legal) | Signed assessment: exposure / suspected / confirmed; notification decision | Possible missed legal obligations |
| RM-0.4 | Remove legacy order emits to the tenant room; add a test | VG-04, SR-02 | Normal QA path (staging if available, otherwise local tests) | Technical Lead | ~0.5–1 day including tests | Code review; test; guest socket receives no order events | Diner data reachable by unauthenticated listeners |
| RM-0.5 | Remove (or restrict) the WhatsApp test route; review provider usage | VG-05, SR-03 | None | Technical Lead | < 0.5 day, plus provider-log review | Route returns 404/401 in production; usage review recorded | Messaging cost abuse and spam |
| RM-0.6 | Confirm a verified database backup exists before any remediation | VG-06, MDR-12 | Hosting-account access | Technical Lead | ~1–2 hours, if access exists | Backup date and scope recorded | Irrecoverable data loss during or after remediation |
| RM-0.7 | Name the incident lead, the security owner and the remediation approver; approve this plan | MDR-03 (partial), MDR-11 | None | Managing Partner | Hours | Signed approval of doc 03 | Remediation stalls without authority |
| RM-0.8 | Adopt checklist 04 as the interim incident procedure; open an incident record for SR-06/SR-01 | VG-41 | RM-0.7 | Managing Partner | Hours | Incident record `INC-…` opened | Inconsistent, undocumented response |

## 3. Priority 1 — Business foundation

| ID | Action | Closes | Dependency | Owner role | Estimated effort | Completion evidence | Risk if delayed |
|---|---|---|---|---|---|---|---|
| RM-1.1 | Verify legal identity and brand; correct the in-app company name | MDR-01, MDR-02, VG-12 | Counsel/CA **[LGR]** | Managing Partner (Technical Lead for the code change) | Code change: < 0.5 day. Verification: not assessable | Registration particulars on file; apps show eZentix Labs LLP | Contracts and clients see the wrong entity |
| RM-1.2 | Approve the document-control system and the Phase 2 pack; issue Phase 1 v0.2 with the audit corrections | VG-13, VG-52, MDR-22 | RM-0 complete or in progress | Managing Partner | Review: not assessable. v0.2 edits: ~1–2 days | Approval record; v0.2 published with change log | No authoritative policies |
| RM-1.3 | Confirm the team roster and RACI holders; set up break-glass access | MDR-03, VG-15 | None | Managing Partner | Not assessable | Position register; break-glass access tested | Single point of failure persists |
| RM-1.4 | Approve the price list, rate card and discount limits; start the quotation register | MDR-04, VG-18 | MDR-18 (service catalogue) | Managing Partner | Not assessable | Approved price list v1; register in use | Inconsistent quotes and margins |
| RM-1.5 | Approve support tiers, hours and operational defaults | MDR-05, MDR-21 | MDR-06 (to measure) | Managing Partner | Not assessable | Approved support policy | Undefined client obligations |
| RM-1.6 | Company GitHub organisation; repository transfer; 2FA; branch protection; account inventory; access register | MDR-10, VG-14, VG-44 | RM-0.1 | Technical Lead (Managing Partner approves) | ~1 day setup plus account transfers (not assessable) | Organisation live; account register; access register | Company does not control its own IP and systems |
| RM-1.7 | Confirm Client A's status; counsel drafts the agreement, SLA and data-processing terms; review diner policy pages | MDR-08, VG-39, VG-37 | RM-1.1 | Managing Partner **[LGR]** | Not assessable | Signed agreement or dated plan; policy pages marked reviewed | Uncontracted liability and data roles |
| RM-1.8 | Licence notice decision and application | VG-10 | Counsel **[LGR]** | Managing Partner | Code/repository change: < 0.5 day | Licence notice in repository and package files | Ambiguous licence on a visible codebase |
| RM-1.9 | Run the quality gate on `main`; fix failures; add CI; start release tagging and the release log | VG-27, VG-28, VG-30 | RM-1.6 (for branch protection) | Technical Lead | Not assessable until the gate is run (failures recorded on 2026-11-19 suggest a few days) | Green CI required on `main`; first tagged release | Regressions reach clients; unknown deployed versions |
| RM-1.10 | Socket Inactive check in cloud mode; token revocation design | VG-07 | RM-0.4 | Technical Lead | ~1–3 days | Deactivated user refused on staging | Former staff keep live access |

## 4. Priority 2 — Operational maturity

| ID | Action | Closes | Dependency | Owner role | Estimated effort | Completion evidence | Risk if delayed |
|---|---|---|---|---|---|---|---|
| RM-2.1 | Requirement approval: CRD for each engagement; change-request log with approvals; decision log | VG-21, VG-22 | RM-1.2 | Project Manager | Not assessable | Signed CRDs; CR log with approvals | Scope disputes, unpaid work |
| RM-2.2 | QA and release sign-off: regression cases, QA report, UAT form, release notes, PR review, deployment procedure and hosting register | VG-24, VG-26, VG-29, VG-31, VG-33 | RM-1.9; RM-2.6 | Technical Lead (QA Engineer once staffed) | Not assessable | QA report and release notes for each release; hosting register | Defects and failed releases reach clients |
| RM-2.3 | Client support tracking: central help desk; communication templates; client and renewal register | VG-40, VG-42, VG-43 | MDR-06; RM-1.5 | Customer Support | Tool setup: not assessable | Every contact logged; register complete | Missed issues and renewals |
| RM-2.4 | Monitoring and backup procedures: uptime and error alerts; backup/DR policy and restore test; skipped-print-job alert | VG-35, VG-36, MDR-12, MDR-14 | RM-0.6 | Technical Lead | Monitoring: ~1 day. Print alert: ~1–2 days. Restore test: not assessable | Alert test record; restore-test record | Outages and data loss unnoticed |
| RM-2.5 | Standardise onboarding, handover and offboarding: tracker; handover checklist (including a Client A retrospective); offboarding procedure; data-export procedure | VG-23, VG-25, VG-51, VG-38, MDR-15, MDR-16 | RM-1.7 | Project Manager | Not assessable | Signed checklists; tested export procedure | Ownership and data-handling gaps at start and end of contracts |
| RM-2.6 | Approve and build staging, with a demo environment on synthetic data | VG-34, MDR-13 | RM-1.6 | Technical Lead | Not assessable (hosting choices) | Staging live with separate secrets and data | Testing on production |
| RM-2.7 | Security hardening (headers, rate limits, CORS allow-list); dependency patching; monthly findings review | VG-08, VG-09, VG-11 | RM-1.9 | Technical Lead | Hardening: ~1–2 days. Patching: not assessable until audit is re-run | Audit report with zero Critical; review minutes | Known weaknesses persist |
| RM-2.8 | Commercial operations: CRM; invoicing process; refund policy and procedure; website claims review | VG-17, VG-47, VG-50, VG-19, MDR-06, MDR-07, MDR-25 | RM-1.4 | Managing Partner | Not assessable | Tools in use; approved refund procedure; website review record | Revenue leakage; disputes; misrepresentation |

## 5. Priority 3 — Growth readiness

| ID | Action | Closes | Dependency | Owner role | Estimated effort | Completion evidence | Risk if delayed |
|---|---|---|---|---|---|---|---|
| RM-3.1 | Hiring and contractor processes: contractor legal pack signed before any access; performance framework once ≥2 employees | VG-45, VG-46, MDR-17 | RM-1.6, RM-2.6, Priority 0 closed **[LGR]** | Managing Partner | Not assessable | Signed agreements before access; first review cycle | IP ownership gaps; unmanaged growth |
| RM-3.2 | Product documentation: client-facing user guides and release history; keep the feature-status list current | (process 06 §3.1) | RM-2.2 | Product Owner | Not assessable | Published guides; dated feature-status list | Support load; sales overclaims |
| RM-3.3 | Customer success: onboarding health checks, periodic client reviews, renewal outreach | (process 06 §3.9) | RM-2.3 | Customer Support | Not assessable | Review records per client | Churn |
| RM-3.4 | Service-level reporting and KPI dashboard | VG-49 | RM-2.3, RM-2.4 | Managing Partner | Not assessable | First monthly dashboard and SLA report | Decisions without data |
| RM-3.5 | Commercial improvement: cost per client; tier decision and entitlement build if chosen | VG-48, VG-20, MDR-19 | RM-1.4 | Managing Partner | Entitlements: not assessable | Cost report; tier decision | Unknown margins; unenforceable tiers |
| RM-3.6 | Frontend tests for checkout, order edit and billing | VG-32 | RM-1.9 | Technical Lead | Not assessable | Tests running in CI | UI regressions |
| RM-3.7 | Compare the pack with the reference PDF, if provided | VG-16 | PDF available | Managing Partner | ~0.5 day | Comparison note | Structural gaps unknown |

## 6. Coverage check

Every validated gap (VG-01 to VG-52) is assigned to exactly one roadmap item; the mapping is the "Target phase" column of the gap register. Roadmap items RM-3.2 and RM-3.3 come from the brief's growth-readiness list rather than from a gap.

## 7. 30 / 60 / 90-day view

| Window | Focus | Items |
|---|---|---|
| Days 0–14 | Contain and assess | RM-0.1 to RM-0.8 |
| Days 15–30 | Foundations | RM-1.1 to RM-1.10 |
| Days 31–60 | Operate: requirements, QA/release, support tracking | RM-2.1, RM-2.2, RM-2.3, RM-2.7 |
| Days 61–90 | Operate: monitoring, onboarding/offboarding, staging, commercial | RM-2.4, RM-2.5, RM-2.6, RM-2.8 |
| Months 4–12 | Grow | RM-3.1 to RM-3.7 |
