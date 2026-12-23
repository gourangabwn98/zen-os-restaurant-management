# MGT-06 — Risk Register

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-MGT-06 |
| Document title | Risk Register |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Reviewer | Technical Lead |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | Monthly (weekly for High while INC-2026-001 is open) |
| Classification | Confidential |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

## 1. Method

Likelihood (L) and Impact (I) on 1–5. Rating = L × I: **15–25 High**, **8–14 Medium**, **1–7 Low**. Scores are this review's assessment and must be confirmed by management [MCR]. Detailed gaps are in `phase-2/02-validated-gap-register.md` (VG-xx).

## 2. Register

| ID | Risk | Evidence | L | I | Rating | Response | Owner role | Links | Status |
|---|---|---|---|---|---|---|---|---|---|
| RSK-01 | Credentials and diner personal data exposed via the formerly public repository remain in git history; third-party copies cannot be excluded | MGT-10 | 3 | 5 | 15 High | Verify key revocation; remove archives; history decision; counsel assessment | Managing Partner | INC-2026-001, MDR-11, MDR-26 | Open |
| RSK-02 | Order data (incl. diner details) sent to unauthenticated socket connections | `sockets/socket.js` legacy emits | 3 | 5 | 15 High | Remove legacy emits; test | Technical Lead | SR-02, VG-04 | Open |
| RSK-03 | Unauthenticated WhatsApp test route abused for cost/spam | `server.js` route | 3 | 3 | 9 Medium | Remove route; review provider usage | Technical Lead | SR-03, VG-05 | Open |
| RSK-04 | No visible signed client agreements, SLA or data-processing terms | None in repository [NVE] | 3 | 5 | 15 High | Confirm Client A status; counsel templates | Managing Partner | SR-04, MDR-08 | Open |
| RSK-05 | Key-person dependency (one primary contributor) | `git shortlog` | 4 | 5 | 20 High | Break-glass access, documentation, second developer | Managing Partner | VG-15, MDR-03 | Open |
| RSK-06 | Backups unverified; restore never tested | [NVE] | 3 | 5 | 15 High | Confirm backup; restore test | Technical Lead | VG-06, MDR-12 | Open |
| RSK-07 | Zen OS IP ownership and licence position unverified | `ISC` licence; two author identities | 2 | 5 | 10 Medium | Counsel review; proprietary notice | Managing Partner | MDR-02, VG-10 | Open |
| RSK-08 | No CI, no release tags: regressions and unknown deployed versions | No workflows; 0 tags | 4 | 3 | 12 Medium | Green gate, CI, tagging | Technical Lead | VG-27/28/30 | Open |
| RSK-09 | No monitoring: outages discovered by clients | No monitoring config | 3 | 4 | 12 Medium | Monitor `/api/health`; alerts | Technical Lead | VG-35, MDR-14 | Open |
| RSK-10 | Support issues missed (tickets stay in client databases) | `supportRoutes.js` | 4 | 3 | 12 Medium | Central support log, then help desk | Customer Support | SR-05, VG-40 | Open |
| RSK-11 | Unapproved commercial/service commitments given to clients | Audit AUD-05, AUD-19 | 3 | 3 | 9 Medium | Approve defaults; mark [MCR] until then | Managing Partner | MDR-04/05/21 | Open |
| RSK-12 | Deactivated staff keep live socket access; long-lived tokens | `sockets/socket.js:108–109` | 2 | 4 | 8 Medium | Inactive check both modes; revocation | Technical Lead | VG-07 | Open |
| RSK-13 | Vulnerable dependencies | Audit of 2026-11-19; current [NVE] | 3 | 3 | 9 Medium | Re-run audit; patch | Technical Lead | VG-09 | Open |
| RSK-14 | Product limitations oversold (multi-outlet, offline, aggregators) | Single-tenant design; offline partial | 3 | 3 | 9 Medium | Feature-status list; disclosure in sales | Sales & BD | MDR-09, MDR-18 | Open |
| RSK-15 | Refunds handled inconsistently (no automatic refund) | `paymentService.js`, `payFirstService.js` | 3 | 3 | 9 Medium | Refund policy and SOP | Finance & Admin | VG-50, MDR-25 | Open |
| RSK-16 | Lost paper KOTs: print jobs older than 30 minutes are skipped without alert | `printerDeviceService.js:93` | 3 | 3 | 9 Medium | Skipped-job alert; staff training | Technical Lead | VG-36 | Open |
| RSK-17 | Testing and demos on production (no staging) | No staging config | 3 | 3 | 9 Medium | Approve and build staging | Technical Lead | VG-34, MDR-13 | Open |
| RSK-18 | Confidential documents accidentally committed (documentation folder sits untracked in the product repository) | `git status` | 2 | 4 | 8 Medium | Move to a controlled repository | Managing Partner | MDR-30 | Open |

## 3. Summary

| Rating | Count |
|---|---|
| High | 5 (RSK-01, RSK-02, RSK-04, RSK-05, RSK-06; RSK-05 is the highest at 20) |
| Medium | 13 |
| Low | 0 |

No risk is accepted or closed; acceptance requires a Managing Partner record.
