# 10 — Management Review Pack

| Field | Value |
|---|---|
| Document ID | EZL-P2-10 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft for approval) |
| Owner | Managing Partner **[MCR]** |
| Reviewer | Technical Lead |
| Approver | Designated Partners |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | At the approval meeting |
| Classification | Confidential |
| Status | Draft |

## 1. Company and product identity

| Item | Position | Evidence status |
|---|---|---|
| Company | **eZentix Labs LLP** | Confirmed by management instruction (2026-12-16). Registration particulars (LLPIN, GSTIN, PAN, registered office, Designated Partners) **not verified [LGR]** |
| Product | **Zen OS**, a restaurant ordering, kitchen, billing, printing and operations platform developed and operated by eZentix Labs LLP | Product name confirmed by management. Trademark, copyright ownership and contributor IP assignment **not verified [LGR]** |
| In-product naming | The admin Help page shows a different company name (audit AUD-02); the customer app shows "eZentix Labs" without "LLP" | **Verified**. Correction is a code change outside this scope (VG-12) |

## 2. Current operating picture

**Technical (verified in the repository):**

- One Node.js backend, one MongoDB database per restaurant outlet, four web apps (admin/POS, customer, waiter, kitchen), a React Native rider app, and an on-premises Windows print service.
- Integrations: PhonePe, Firebase, Twilio/MSG91 and Cloudinary.
- 74 backend test files exist. Their pass status on the current branch was **not re-run [NVE]**.
- No CI pipeline, no release tags, no staging configuration, no monitoring configuration.

**Business (mostly not verifiable):**

- One evidenced client deployment ("Client A") with a documented change round.
- Commercial terms, contracts, pricing, team structure, accounting and support operations are **not evidenced in the repository [NVE]**.
- Commit history shows 166 of 174 commits by one author identity, so the business depends heavily on one person.

## 3. Major strengths

| Strength | Evidence |
|---|---|
| Server-authoritative business rules: price, order status, payments, roles and stock enforced on the server | `CLAUDE.md`; `utils/orderStateMachine.js` |
| Payments marked paid only on a checksum-verified gateway result, applied atomically | `services/paymentService.js` |
| Idempotent KOT/bill printing with a durable local queue | `print-service/src/queue.js`; `KOTJob` unique index |
| PII-stripped kitchen feed by design | `CLAUDE.md` socket room rules |
| Thorough existing technical and security documentation | `docs/system-design/`, `docs/developer-collaboration-audit/`, `SECURITY_AUDIT.md` |
| Requirement-ID discipline in client change work | `docs/HOTEL_KHOAI_CHANGE_ROUND.md` |

## 4. Major risks

| ID | Risk | Status |
|---|---|---|
| SR-06 | **The Zen OS repository is publicly visible** on GitHub | **Verified** 2026-12-16 |
| SR-01 | Two printer-device keys, and customer name/phone fields in one archive, are committed to that repository | **Verified** (whether the keys are still active: [NVE]) |
| SR-02 | Order data is sent to unauthenticated socket connections | **Verified** at code level (exploitation: [NVE]) |
| SR-03 | An unauthenticated route sends WhatsApp messages | **Verified** at code level |
| SR-04 | No signed client agreements visible | **[NVE]** |
| SR-05 | Support tickets not visible centrally | **Verified** |
| — | Key-person dependency; no CI, monitoring or verified backups | Verified / [NVE] for backups |

**No breach has been established.** The evidence shows exposure; whether anyone used it is unknown and is the first question of the incident process.

## 5. Validated gap statistics

Phase 1 reported 55 gaps. Re-validation found mixed classification dimensions, decisions counted as gaps, a strength, a product constraint and a duplicate. The validated register ([02](02-validated-gap-register.md)) holds **52 unique gaps, none resolved**.

| Priority | Count |
|---|---|
| P0 — immediate risk review | 7 |
| P1 — business foundation | 14 |
| P2 — operational maturity | 24 |
| P3 — growth readiness | 7 |
| **Total** | **52** |

| Implementation status | Count | Evidence status | Count |
|---|---|---|---|
| Implemented but defective | 9 | Verified | 24 |
| Partially Implemented | 16 | Partially verified | 12 |
| Not Implemented | 27 | [NVE] | 16 |

Audit of the Phase 1 pack: **30 findings** (Critical 1, High 5, Medium 13, Low 11). See [01](01-phase-1-documentation-audit.md).

## 6. Decisions requiring management approval

25 decisions are open ([05](05-management-decision-register.md)). The most urgent:

| ID | Decision | Approver |
|---|---|---|
| MDR-23 | Repository visibility | Managing Partner |
| MDR-11 | Remediation approach for committed credentials and data, including git history | Managing Partner + counsel |
| MDR-12 | Backup confirmation and backup/DR policy | Managing Partner |
| MDR-01 / MDR-02 | Legal identity verification; IP ownership | Designated Partners **[LGR]** |
| MDR-03 | Team roster and role holders | Designated Partners |
| MDR-08 | Client A contract and delivery status | Managing Partner |
| MDR-22 | Adoption of this documentation pack and owners | Designated Partners |

## 7. Recommended immediate actions (subject to approval)

1. Decide repository visibility after capturing evidence (RM-0.1).
2. Confirm a verified database backup exists (RM-0.6).
3. Revoke and reissue the two printer-device keys (RM-0.2).
4. Remove the legacy socket emits and the unauthenticated test route through the normal release path (RM-0.4, RM-0.5).
5. Open an incident record and have counsel assess the personal-data exposure (RM-0.3, RM-0.8) **[LGR]**.
6. Name the incident lead, security owner and remediation approver (RM-0.7).

## 8. 30 / 60 / 90-day priorities

| Window | Priorities |
|---|---|
| By day 30 | Priority 0 complete; legal identity and IP verification started; documentation pack approved; roster, pricing and support policies decided; GitHub organisation and access governance; CI and release tagging |
| By day 60 | Requirement approval and change control in use; QA and release sign-off; central support tracking; security hardening |
| By day 90 | Monitoring and restore test; onboarding, handover and offboarding standardised; staging live; commercial processes (CRM, invoicing, refunds) |

Detail: [09 — Roadmap](09-phase-2-implementation-roadmap.md). Timeframes are planning targets **[MCR]**.

## 9. Legal and compliance review requirements **[LGR]**

| # | Item | Related |
|---|---|---|
| L-1 | Verify eZentix Labs LLP's registration particulars | MDR-01 |
| L-2 | Zen OS trademark position; copyright ownership; contributor IP assignments | MDR-02, MDR-17 |
| L-3 | Personal-data exposure assessment and any notification duties (including DPDP Act 2023; CERT-In directions if applicable) | SR-01, SR-06 |
| L-4 | Client agreement, SLA schedule and data-processing terms | SR-04, MDR-08 |
| L-5 | Review of diner-facing Terms, Privacy and Refund pages in the customer app | VG-37 |
| L-6 | Licence notice for the codebase | VG-10 |
| L-7 | Data-retention periods, including tax-record retention (with a CA) | MDR-16 |
| L-8 | GST invoicing format and treatment (with a CA) | MDR-07 |
| L-9 | Contractor NDA and services agreement | MDR-17 |
| L-10 | Payments regulatory position: eZentix Labs LLP not holding diner funds | Operating model §1 |
| L-11 | Employment documentation, statutory registrations and POSH applicability | Phase 1 Doc 10 |

## 10. Approval and sign-off

| Item | Decision (approve / amend / reject) | Approver | Date | Signature |
|---|---|---|---|---|
| Security remediation plan (03) and incident checklist (04) | | Managing Partner | | |
| Validated gap register (02) | | Managing Partner | | |
| Management decision register (05): decisions recorded individually | | Designated Partners | | |
| Operating model (06) and RACI (07) | | Designated Partners | | |
| Approval and document control (08) | | Designated Partners | | |
| Roadmap (09) | | Designated Partners | | |
| Authorisation to issue Phase 1 v0.2 with the audit corrections (01) | | Managing Partner | | |

## 11. Validation record

Checks run on 2026-12-16 after all Phase 2 documents were written.

| Check | Result |
|---|---|
| Internal Markdown links and anchors (Phase 1 + Phase 2) | 134 checked, 0 broken |
| Table structure (every row matches its header's column count, all documents) | Pass. One defect found and fixed during validation: the audit table (01) was missing its Severity cell in all 30 rows |
| Phase 2 document IDs | 11 headers, all unique (EZL-P2-00 to EZL-P2-10) |
| Gap IDs | 52 records, 52 unique (VG-01 to VG-52, no gaps in sequence) |
| Gap statistics reconcile with register rows | Pass (priority, category, implementation-status and evidence-status totals each = 52; recomputed from rows; three hand-written tables corrected during validation) |
| Audit statistics reconcile with rows | Pass (30 findings: 1/5/13/11; 15 addressed / 15 open; status split corrected during validation) |
| RACI (07) | 39 activities, each with exactly one Accountable role |
| Roadmap coverage | Every VG maps to an existing roadmap item that lists it; every referenced RM and MDR ID is defined (25 decisions) |
| Company name | "eZentix Labs LLP" used for the company. The incorrect historical name appears only as evidence in the audit (01). The short form "eZentix Labs" appears only inside quoted product evidence |
| Product name | "Zen OS" used consistently; no legacy product names in Phase 2 documents |
| Mermaid | 15 diagram blocks across both phases pass a structural lint (not rendered). The Office lock file in `diagrams/` is binary and is not a diagram (AUD-25) |
| Secrets and personal data (Phase 2) | None found. Only false-positive digit runs inside the checksum table |
| Phase 1 integrity | All 30 files match the SHA-256 baseline recorded before Phase 2 (01 Appendix A): **unchanged** |
| Files outside `business-documentation/` | None changed (`git status` shows only the untracked `business-documentation/` folder; no diff to tracked files) |
