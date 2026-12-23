# 01 — Phase 1 Documentation Audit

| Field | Value |
|---|---|
| Document ID | EZL-P2-01 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft) |
| Owner | Documentation owner **[MCR]** (proposed: Managing Partner) |
| Reviewer | Technical Lead |
| Approver | Managing Partner **[MCR]** |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | On approval of Phase 1 v0.2 |
| Classification | Confidential |
| Status | Draft |

## 1. Scope and method

**Reviewed:** all 29 Phase 1 files in `business-documentation/` (README, documents 00–16, 2 gap-analysis files, 6 templates, 3 Mermaid diagrams). A 30th file, an Office lock file, was found in `diagrams/`; it was not part of Phase 1 output (finding AUD-25).

**Method:**
1. Read every document for naming, consistency, contradictions, duplicated content, unsupported claims, ownership and approvals.
2. Re-verified factual claims against the repository (branch `from-android-print`, 2026-12-16) using read-only commands: `git ls-files`, `git log`, `git shortlog`, `git tag`, `grep` with line numbers, count-only and boolean-only inspection of archive entries, and `gh repo view` for visibility metadata.
3. Ran mechanical checks: internal links (103 links, 0 broken), document-ID uniqueness (25 IDs, all unique), RACI rule (27 rows, each with exactly one Accountable) and Mermaid structure (10 blocks, no errors).

**Not done:** application tests, builds, lint and `npm audit` were **not** re-run. Builds write into application folders, and tests may read environment files, both outside the permitted scope. Statements about test health therefore remain **[NVE]** for the current branch.

## 2. Severity scale

| Severity | Meaning |
|---|---|
| Critical | A material risk omitted or understated; immediate management attention |
| High | Incorrect fact or missing process that would mislead management or a client |
| Medium | Inconsistency, unsupported commitment or unclear ownership needing correction before approval |
| Low | Accuracy, wording or hygiene issue |

## 3. Findings

"Status" means: **Open** = correction proposed for Phase 1 v0.2 (Phase 1 file unchanged); **Addressed in Phase 2** = the Phase 2 documents contain the corrected treatment, but the Phase 1 file is still unchanged.

| ID | Document | Finding | Severity | Evidence | Required Correction | Status |
|---|---|---|---|---|---|---|
| AUD-01 | 00 §7; 15 §2.1; gap G-04, C-01; roadmap | Phase 1 did not establish that the GitHub repository is **publicly visible**. That makes the committed credentials, customer data, security audit (`SECURITY_AUDIT.md`), internal docs and source code accessible to anyone, so Phase 1 understated the exposure | Critical | `gh repo view --json visibility` → `PUBLIC` (2026-12-16) | Make public visibility the top risk; add a separate decision on visibility | Addressed in Phase 2 (03 SR-06, 05 MDR-23) |
| AUD-02 | 00 §2, §8; 03 §4; 08 §5; 13 §4.3; 14 §2; gap G-01, M-01 | Company identity is treated as unresolved, and Phase 1 lists **"CharubalaInc LLP"** as a candidate company name. Management has since confirmed **eZentix Labs LLP** as the company and **Zen OS** as the product | High | Management instruction 2026-12-16. Historical evidence: `admin/src/pages/admin/HelpPage.jsx` (line 31) still defines the support company constant as "CharubalaInc LLP"; `customer/src/pages/ProfilePage.jsx` shows "Powered by eZentix Labs" | In v0.2, name eZentix Labs LLP as the company and Zen OS as the product; keep "CharubalaInc LLP" only as historical evidence in this audit; record legal registration, trademark and IP verification as **[LGR]**; the in-app name remains a code fix outside this scope (VG-12) | Addressed in Phase 2 |
| AUD-03 | 00 §7 item 1; 15 §3.4 (R-01); gap C-01; roadmap 0.1–0.2 | Says credentials **and** client personal data sit in "committed archives" (plural). Verification: **both** tracked archives contain a `.env` with a printer key (the keys differ), but **only** `Admin_provider.zip` contains a print queue with customer fields (4 non-empty phone fields, 5 non-empty name fields). The older system-design doc's claim that the second archive holds queue data is not supported | High | Count/boolean-only inspection of `Admin_provider.zip` and `print-service/client-update-2026-10-10.zip`; key comparison by hash (unequal) | Split into a credentials item and a personal-data item with archive-specific wording | Addressed in Phase 2 (VG-02, VG-03; SR-01) |
| AUD-04 | gap-analysis/EXISTING-VS-REQUIRED §3; Phase 1 final report | Gap statistics are not reliable. Categories mix implementation status, evidence status, risk type and decision status, so they are not mutually exclusive. Three items carry two classifications. The total of 55 includes one strength (Q-01), one product constraint (S-07), five pure management decisions and one duplicate (S-06 ≡ O-02). The priority total includes a non-standard value ("P1 before any contractor starts") | High | Gap register rows | Replace with the validated register | Addressed in Phase 2 (02) |
| AUD-05 | 02 §2.3, §4; 03 §2.1, §2.4; 06 §9; 07 §5, §7; 11 §10; 13 §3.5; 15 §3.2–3.3 | Specific operational commitments are written as policy without **[MCR]**: client acknowledgement within 4 business hours; 48-hour maintenance notice; incident report within 3 business days; retrospective review within 2 business days; review turnaround of 1 business day; 2-hour lateness notice; sales handover within 2 business days; quarterly access review; ≤5-minute screen lock; hiring triggers ("more than 2 hours a day on support") | High | Document text | Label each as "Recommended default **[MCR]**" until approved | Open |
| AUD-06 | Pack-wide (missing process) | No refund process or refund/discount approval workflow. The product has **no automatic refund**: code comments say a person must refund or re-bill, and a paid-after-cancel case is only logged to the server console | High | `restaurant-server/services/paymentService.js:66, 313`; `services/payFirstService.js:26` | Add a refund policy decision and approval workflow | Addressed in Phase 2 (05 MDR-25; 08 §3.10) |
| AUD-07 | 08 §1, §7; gap C-09 | States that no privacy policy or terms exist. The customer app has Terms, Privacy, Refund and Contact pages, explicitly **not yet reviewed** by the owner (`POLICY_REVIEWED = false`) | Medium | `customer/src/pages/PolicyPage.jsx` (header comment, line ~22); routes in `customer/src/App.jsx:99–102` | Change status to "drafted in product, unreviewed **[LGR]**" | Addressed in Phase 2 (VG-37) |
| AUD-08 | 15 §4.5 | The post-deployment smoke test places a real order in production. In Zen OS, sending an order to the kitchen deducts stock, prints a KOT and counts toward revenue, so the test could distort a client's inventory and reports | Medium | `CLAUDE.md` (Inventory; order flow); 15 §4.5 text | Make the smoke-test method a management decision; prefer read-only checks or an agreed, reversible test procedure | Addressed in Phase 2 (05 MDR-24) |
| AUD-09 | 05 §8.1 vs 08 §9.2 and HANDOVER-CHECKLIST D1 | Contradiction: Doc 05 withholds "source code and admin credentials" until final payment, but Doc 08 and the checklist create the client's admin account with the client's own phone at go-live (Zen OS subscription) | Medium | Document text | Clarify: Zen OS subscription clients receive restaurant admin access at go-live; custom-project source code and infrastructure credentials transfer per contract after final payment **[LGR]** | Open |
| AUD-10 | 07 §7; 14 §4; gap analysis; roadmap | "P1" means three different things: incident/support priority, gap priority, and (near-identically) roadmap "Phase 1" | Medium | Document text | Use SEV-1 to SEV-4 for incidents and tickets; P0–P3 for gap and roadmap priority; Critical/High/Medium/Low for defects and audit findings | Addressed in Phase 2 |
| AUD-11 | Pack-wide | Status tags differ from the required scheme (⚖ and "Not Verifiable" instead of [LGR] and [NVE]) | Medium | Document text | Convert in v0.2 | Addressed in Phase 2 |
| AUD-12 | Pack-wide | Document metadata is incomplete: no reviewer, creation date, last-updated date, review date or classification per document; only the README carries a date | Medium | Document headers | Adopt the metadata standard | Addressed in Phase 2 (08 §5) |
| AUD-13 | Pack-wide (missing processes) | No client offboarding process; no invoice approval workflow; no product-management/roadmap process; document control limited to README §5 | Medium | Absence in documents 00–16 | Define these processes | Addressed in Phase 2 (06, 08) |
| AUD-14 | 07 §7; 15 §3.7 | No defined approver for client, regulator or public communications during a security incident | Medium | Document text | Define the communication approval authority | Addressed in Phase 2 (04, 08 §3.11) |
| AUD-15 | roadmap 0.2; 15 §3.4; 07 §7 | Wording presumes a personal-data incident ("assess … as a personal-data incident; incident report filed"). There is evidence of **exposure** (public repository plus data in an archive), but no evidence that anyone accessed the data without authorisation | Medium | Document text; [NVE] for access | Reword: "assess whether a notifiable personal-data breach has occurred **[LGR]**" | Addressed in Phase 2 (03, 04) |
| AUD-16 | 06 §8 | The environment table labels inferred production hosting (Render/Vercel/Atlas) as "Implemented" | Medium | `docs/system-design/17-deployment-infrastructure.md` marks hosting as inferred | Change to **[NVE]** | Open |
| AUD-17 | README; 02 §2.2; pack-wide | Ownership is unclear: the pack owner and most document owners are "[MCR]" or "covered by the technical owner"; nobody is named as accountable for approving the pack | Medium | README pack-owner row | Management decision on document ownership | Addressed in Phase 2 (05 MDR-22; 08 §6) |
| AUD-18 | 00 §3.2; 05 §8.3; 08 §5–§7; 03 §2.4; 10 | Legal references (Copyright Act 1957 s.17–19, DPDP Act 2023 fiduciary/processor roles, RBI Payment Aggregator framework, MSMED Act, POSH) are mostly flagged ⚖, but some table cells (e.g. 08 §6, §7 "Recommended position") read as settled positions | Medium | Document text | Tag each statement **[LGR]** and phrase it "for counsel to confirm" | Open |
| AUD-19 | 07 §5; 13 §5 | The client-communication cadence and the 12 templates commit eZentix Labs LLP to service levels (maintenance-notice periods, update frequencies) that management has not approved | Medium | Document text | Mark as drafts pending decisions on support tiers and business hours | Open |
| AUD-20 | 00 §6; 12 §2 | "~76 backend test files": there are **74** `*.test.js` files (76 entries including helpers) | Low | `ls restaurant-server/test` | Correct the figure | Open |
| AUD-21 | 00 §1, §8; 02 §2.1; gap G-05 | "≈98% of commits from one account" is inaccurate: **166 of 174 (95.4%)** are by the primary author identity; the other 8 are by a second identity that may be the same person **[NVE]** | Low | `git shortlog -sn HEAD` | Correct the figure; describe as "two author identities, possibly one person" | Open |
| AUD-22 | 04 §6 | "Home delivery: built on a branch". `restaurant-server/services/deliveryService.js` is present on the current branch; production deployment is **[NVE]** | Low | File present | Correct the wording | Open |
| AUD-23 | 13 §5 (T1, T8, T9, T11); several documents | The short form "eZentix Labs" appears in template subject lines and sign-offs; business-facing templates should use "eZentix Labs LLP" | Low | Document text | Use the full company name in templates and signatures | Open |
| AUD-24 | 06 §10, 11 §6, 15 §4.3; 07 §7 and 14 §4; 02 §6 and 05 §7 | Duplicated definitions (release gate; incident severity; approval authority) risk drifting apart | Low | Document text | Name one source for each and cross-reference it from the others | Open |
| AUD-25 | `diagrams/` | An Office lock file (`~$SINESS-WORKFLOW.mmd`) appeared after Phase 1, probably from opening the diagram in an Office application. Not created by Phase 1; **not deleted by this audit** | Low | File listing | Remove once the file is closed in the editor (owner action) | Open |
| AUD-26 | `diagrams/*.mmd` | Diagram files carry no document ID, version or owner | Low | File headers | Add a metadata comment block | Open |
| AUD-27 | README §4; 05; 08 | Evidence cited from a file outside the repository (`D:\Adds_cafe\business-docs\…`) that other reviewers cannot open | Low | Path references | Move it into the controlled document repository, or mark it **[NVE]** for other reviewers | Open |
| AUD-28 | 00 §5 | Speculation that earlier branding indicates "a previous client or a rebrand" | Low | Document text | Mark **[NVE]** or remove | Open |
| AUD-29 | 10 §4.2 | Advises rotating the backend signing secret during offboarding without stating that this signs out **all** users (diners, staff, admins), which would disrupt live service | Low | Document text | Add the impact and require a change window outside service hours **[MCR]** | Open |
| AUD-30 | 15 (security sections) | A tracked Android `debug.keystore` (`delivery-app/android/app/`) is not mentioned. It is normally a standard development keystore, not a release key; whether any release build uses it is **[NVE]** | Low | `git ls-files` | Note in the security plan; confirm release signing uses a separate, company-held key | Addressed in Phase 2 (03 §4) |

## 4. Summary

| Severity | Count | IDs |
|---|---|---|
| Critical | 1 | AUD-01 |
| High | 5 | AUD-02, AUD-03, AUD-04, AUD-05, AUD-06 |
| Medium | 13 | AUD-07 to AUD-19 |
| Low | 11 | AUD-20 to AUD-30 |
| **Total** | **30** | |

| Status | Count |
|---|---|
| Addressed in Phase 2 (Phase 1 file still unchanged) | 15 |
| Open — correction proposed for Phase 1 v0.2 | 15 |

## 5. Checks that passed

| Check | Result |
|---|---|
| Internal Markdown links and anchors (Phase 1) | 103 checked, 0 broken |
| Document IDs | 25 IDs, all unique |
| Phase 1 RACI (doc 02 §5) | 27 activities, each with exactly one Accountable role |
| Mermaid diagrams (Phase 1) | 10 blocks; structural lint passed (not rendered) |
| Secrets / personal data in Phase 1 text | None found by pattern scan |
| Version labels | Consistent (all 0.1) |

## 6. Recommended next step

Management reviews this audit together with the decision register (05). Once MDR-22 (pack ownership and approval) is decided, the documentation owner produces **Phase 1 v0.2**, applying the "Open" corrections above, and records each correction against its AUD ID.

## Appendix A — Phase 1 integrity baseline

SHA-256 prefixes recorded **before** any Phase 2 work (2026-12-16). Re-computed at the end of Phase 2; see the [Management Review Pack §11](10-management-review-pack.md#11-validation-record) for the comparison.

| SHA-256 (first 16 hex) | File |
|---|---|
| 577b640c793a40f2 | README.md |
| 4ec49adaea6d04e4 | 00-Company-Overview.md |
| 37c0b23885326693 | 01-Business-Process-Flow.md |
| de99bc167a2358f5 | 02-Roles-and-Responsibilities.md |
| 16625024772deb55 | 03-Departmental-Policies.md |
| 4ecabaa55f3ec960 | 04-Customer-Requirement-Document.md |
| 3e778318b67d8f51 | 05-Pricing-and-Quotation-Policy.md |
| 51ad2bb2814f9b73 | 06-Project-Implementation-Document.md |
| 2f11e8244ad46e5f | 07-Communication-and-Reporting-Policy.md |
| 45e6fb6e2eb45dd9 | 08-Customer-Agreement-and-Handover.md |
| 8bbc50ad3485e515 | 09-Organization-Structure.md |
| 79164ee27f564ea5 | 10-Employee-Management-SOP.md |
| c803a9b78bf32701 | 11-Developer-SOP.md |
| f76d9389772eccb9 | 12-QA-SOP.md |
| 8874aa8a83a0c0d6 | 13-Sales-and-Marketing-SOP.md |
| 6d95475020cb801b | 14-Customer-Support-SOP.md |
| 44b5f86269a9b03c | 15-Security-and-Deployment-Policy.md |
| 364371fef2f625c0 | 16-Performance-and-KPI-Framework.md |
| 4f5b2c4fe7dd252a | gap-analysis/EXISTING-VS-REQUIRED.md |
| e5f644c99a7e9f59 | gap-analysis/IMPROVEMENT-ROADMAP.md |
| fea3b0a76b8ca29a | templates/CLIENT-REQUIREMENT-TEMPLATE.md |
| 6bceb1f3639afdc6 | templates/DAILY-REPORT-TEMPLATE.md |
| 5e5f714f32c39b0e | templates/HANDOVER-CHECKLIST.md |
| 49d5644bf48aea42 | templates/MEETING-MINUTES-TEMPLATE.md |
| 93811e67e09ad8d1 | templates/PROJECT-TRACKER-TEMPLATE.md |
| 5f128ad1299d1948 | templates/QUOTATION-TEMPLATE.md |
| bb9d28a6b3821e52 | diagrams/BUSINESS-WORKFLOW.mmd |
| 9493c3c23641230e | diagrams/CLIENT-ONBOARDING.mmd |
| e1f75bce260ad863 | diagrams/ORGANIZATION-CHART.mmd |
| 0350b5a5e6b9fba2 | diagrams/~$SINESS-WORKFLOW.mmd (not a Phase 1 file) |
