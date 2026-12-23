# MGT-08 — 30/60/90-Day Action Plan

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-MGT-08 |
| Document title | 30/60/90-Day Action Plan |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Reviewer | Technical Lead |
| Approver | Designated Partners [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | Every two weeks |
| Classification | Confidential |
| Status | DRAFT — planning targets, not commitments |
| Based on | `phase-2/09-phase-2-implementation-roadmap.md` (RM-x.y item IDs retained), updated for actions reported after Phase 2 |

Day 0 = date management approves this plan [MCR]. No item is complete unless its completion evidence is recorded.

## 1. Immediately (days 0–14): finish the incident

| # | Action | Roadmap ref | Owner | Status on 2026-12-16 | Completion evidence |
|---|---|---|---|---|---|
| 1 | Record who/when made the repository private (audit log) | RM-0.1 | Managing Partner | State verified private; record pending | Audit-log extract in MGT-10 |
| 2 | Verify both old printer keys are rejected; install and test new keys | RM-0.2 | Technical Lead | Revocation management-reported; verification pending | Revoked-device list + refused-connection test |
| 3 | Commit removal of both archives from the current tree | RM-0.2 | Technical Lead | `Admin_provider.zip` deleted locally, uncommitted; other archive tracked | Commit removing both |
| 4 | Counsel assessment of personal-data exposure [LGR] | RM-0.3 | Managing Partner | Not started | Signed assessment |
| 5 | Remove legacy socket emits; remove test route | RM-0.4, RM-0.5 | Technical Lead | Not started (code unchanged) | Deployed release + tests |
| 6 | Confirm a verified backup | RM-0.6 | Technical Lead | Not started | Backup date/scope recorded |
| 7 | Name Incident Lead and security owner | RM-0.7 | Managing Partner | Not started | Decision in MGT-03 |
| 8 | Decide git-history remediation (MDR-11) | — | Managing Partner + counsel | Open | Decision record |

## 2. By day 30: business foundation

| # | Action | Roadmap ref | Owner |
|---|---|---|---|
| 9 | Verify legal identity; plan in-app company-name correction | RM-1.1 | Managing Partner |
| 10 | Approve document control (POL-14, SOP-24) and adopt this package (MDR-22); move it to a controlled repository (MDR-30) | RM-1.2 | Managing Partner |
| 11 | Confirm roster and RACI holders; break-glass access | RM-1.3 | Managing Partner |
| 12 | Approve price list and discount limits | RM-1.4 | Managing Partner |
| 13 | Approve support tiers, hours and operational defaults | RM-1.5 | Managing Partner |
| 14 | Company GitHub organisation; access register | RM-1.6 | Technical Lead |
| 15 | Client A contract status; counsel drafts agreement/DPA; policy pages reviewed [LGR] | RM-1.7 | Managing Partner |
| 16 | Licence notice decision [LGR] | RM-1.8 | Managing Partner |
| 17 | Green quality gate, CI, release tagging | RM-1.9 | Technical Lead |
| 18 | Inactive-staff socket check | RM-1.10 | Technical Lead |

## 3. By day 60: operate

| # | Action | Roadmap ref | Owner |
|---|---|---|---|
| 19 | CRD and change control in use (SOP-03, SOP-15) | RM-2.1 | Project Manager |
| 20 | QA report, UAT sign-off, release approval in use (SOP-09, SOP-10) | RM-2.2 | Technical Lead |
| 21 | Central support log/help desk (SOP-13) | RM-2.3 | Customer Support |
| 22 | Security hardening and dependency patching | RM-2.7 | Technical Lead |

## 4. By day 90: operate fully

| # | Action | Roadmap ref | Owner |
|---|---|---|---|
| 23 | Monitoring, backup policy and restore test (SOP-22) | RM-2.4 | Technical Lead |
| 24 | Onboarding, handover and offboarding standardised (SOP-02, SOP-23) | RM-2.5 | Project Manager |
| 25 | Staging environment | RM-2.6 | Technical Lead |
| 26 | CRM, invoicing process, refund procedure, website claims review | RM-2.8 | Managing Partner |
| 27 | Incident INC-2026-001 closure decision (MDR-26) | — | Managing Partner |

## 5. After day 90

Growth items RM-3.1 to RM-3.7 (contractor process, product documentation upkeep, customer success, KPI dashboard, cost per client, frontend tests, reference-PDF comparison) per the Phase 2 roadmap.
