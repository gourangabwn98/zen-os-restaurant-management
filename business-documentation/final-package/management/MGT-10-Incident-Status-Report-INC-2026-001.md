# MGT-10 — Incident Status Report: INC-2026-001 (Repository Exposure)

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**
>
> **LEGAL REVIEW REQUIRED [LGR]**
>
> **Classification: RESTRICTED.** Do not include this document in any public-facing export, website, or client-facing material.

| Field | Value |
|---|---|
| Document ID | EZL-MGT-10 |
| Document title | Incident Status Report — INC-2026-001 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Incident Lead (default: Technical Lead [MCR]) |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] (closure) |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | Weekly until closed |
| Classification | Restricted |
| Status | **OPEN — NOT CLOSED** |

## 1. Summary

The GitHub repository holding Zen OS was found **publicly visible** during the Phase 2 audit (2026-12-16). It contained two committed archives holding printer-device keys, and one of those archives also held customer name and phone fields from a print queue. Management has since reported that visibility was addressed and both keys were revoked.

**Current position:** the repository is **verified private**. Key revocation is **management-reported and not independently verified**. Download of the exposed material by third parties **cannot be excluded**. The archives **remain in git history**. Two related code weaknesses remain unfixed. Legal assessment has **not** been done. The incident is **not closed**.

No secret value or personal data is reproduced in this report. Evidence was gathered with read-only commands and refers to material by type and location only.

## 2. Incident record

| Field | Value |
|---|---|
| Incident ID | INC-2026-001 |
| Opened | 2026-12-16 (exposure identified in Phase 2 audit; formal opening date to be confirmed by the Incident Lead [MCR]) |
| Current severity | SEV-2 (exposure with unknown use). Raise to SEV-1 if any evidence of key use or data misuse emerges |
| Classification | **Exposure** — not established as a breach; not ruled out (see §6) |
| Related risks | Phase 2 SR-06, SR-01, SR-02, SR-03 (`phase-2/03-security-remediation-plan.md`) |
| Related decisions | MDR-11, MDR-23, MDR-26 ([MGT-03](MGT-03-Management-Decision-Register.md)) |

## 3. Timeline (facts with source)

| Date (UTC) | Event | Source |
|---|---|---|
| 2026-09-04 | Repository created. Visibility at creation: [NVE] | `gh repo view` (createdAt) |
| 2026-10-05 | Commit `28cbf9f` adds `Admin_provider.zip` containing a `.env` with a printer-device key and a print-queue file with customer name/phone fields (counts only: 4 non-empty phone fields, 5 non-empty name fields) | `git log`; count-only archive inspection (Phase 2) |
| 2026-10-12 | Commit `d6da6f6` adds `print-service/client-update-2026-10-10.zip` containing a `.env` with a **different** printer-device key; no customer data | `git log`; hash comparison (Phase 2) |
| 2026-11-30 → 2026-12-13 | GitHub traffic window available at time of check: **93 clones by 55 unique cloners; 20 page views by 1 unique viewer** | `gh api …/traffic/clones`, `…/traffic/views` (counts only, checked 2026-12-16) |
| 2026-12-16 | Phase 2 audit verifies visibility **PUBLIC** | `gh repo view` |
| 2026-12-16 (after Phase 2) | **Management reports:** visibility issue addressed; both printer keys revoked | Phase 3 brief (management statement) |
| 2026-12-16 | Phase 3 verifies visibility **PRIVATE**; forks: 0 | `gh repo view`; `gh api …/forks` |
| 2026-12-16 | `Admin_provider.zip` found **deleted in the local working tree but not committed**; it remains in `HEAD`, history and all remote branches. `client-update-2026-10-10.zip` remains tracked | `git status`; `git ls-files` |

The exact time the repository was made private, and by whom, is not recorded [MCR: record in the incident timeline].

## 4. Action status

| # | Action | Status | Evidence |
|---|---|---|---|
| 1 | Repository made private | **Independently verified** (state) · who/when: management-reported, details [MCR] | `gh repo view` → PRIVATE (2026-12-16) |
| 2 | Printer-device key from `Admin_provider.zip` revoked | **Management-reported — pending verification** | None available to this review; production admin access not used |
| 3 | Printer-device key from `client-update-2026-10-10.zip` revoked | **Management-reported — pending verification** | As above |
| 4 | New keys issued and installed at the affected outlet(s) | **Not reported — pending** | — |
| 5 | Evidence preserved (visibility history, traffic, clone sources) | **Partially done** — traffic counts recorded here; GitHub retains only 14 days; earlier traffic unavailable | This report §3 |
| 6 | `Admin_provider.zip` removed from the current tree | **Pending** — deleted locally, not committed or pushed | `git status` shows ` D Admin_provider.zip` |
| 7 | `client-update-2026-10-10.zip` removed from the current tree | **Pending** | Still tracked |
| 8 | Git-history remediation | **Pending decision** (MDR-11) | — |
| 9 | Legacy socket events sending order data to unauthenticated connections removed (SR-02) | **Open — not fixed** | `restaurant-server/sockets/socket.js` still contains the three legacy emits |
| 10 | Unauthenticated WhatsApp test route removed (SR-03) | **Open — not fixed** | `restaurant-server/server.js` still contains the route |
| 11 | Access review (collaborators, deploy keys, accounts) | **Pending** | — |
| 12 | Personal-data exposure assessment with counsel | **Pending [LGR]** | — |
| 13 | Communications to client / individuals / regulators | **Not started — requires counsel and Managing Partner approval** | — |
| 14 | Post-incident review | **Pending** | — |

### Category view

| Category | Items |
|---|---|
| Confirmed actions (observed state) | Repository private; zero forks |
| Management-reported actions | Visibility addressed; both keys revoked |
| Independently verified actions | Repository private (state only) |
| Pending verification | Key revocation (old keys rejected by server); new keys installed; who/when visibility changed |
| Pending action | Remove archives from tree; history decision; SR-02 and SR-03 code fixes; access review; legal assessment; communications decision; post-incident review |

## 5. How to verify the management-reported actions

| Reported action | Verification evidence required |
|---|---|
| Keys revoked | Screenshot or export of the Zen OS admin printer-device list showing both old devices revoked (names/IDs only, no key values), **and** a recorded test that a connection with each old key is refused (performed on a safe channel by the Technical Lead) |
| Visibility addressed | Already verified (state). Add: GitHub audit-log entry showing who changed visibility and when |
| New keys installed | Print test at each affected outlet after installation, recorded in the key register (key names only) |

## 6. What cannot be concluded

This review **cannot** conclude any of the following, and nobody should state them without new evidence:

- That nobody accessed the exposed material.
- That no customer information was downloaded.
- That no misuse of the printer keys occurred.

Reasons: the repository was public for an unknown period; GitHub traffic data covers only 14 days (93 clones, 55 unique cloners). Clones by the hosting providers' deployment integrations and by the owner's own machines are included in those counts and cannot be separated here [NVE]. No server or printer-connection logs have been reviewed.

## 7. Remaining risks

| Risk | Note |
|---|---|
| Credentials and customer data remain in git history | Anyone with current or past repository access, or an earlier clone, can retrieve them |
| Possible third-party copies | Cannot be excluded (§6) |
| Keys possibly still active | Until revocation is verified |
| `SECURITY_AUDIT.md` and internal documents were publicly readable | Attackers may know the open weaknesses (SR-02, SR-03 remain unfixed) |
| Old project copies on workstations | Other folders under the owner's workspace may hold `.env` files or copies of archives [NVE] |

## 8. Legal review requirements [LGR]

1. Whether the exposure of diner names and phone numbers is a notifiable personal-data breach under applicable law, including the DPDP Act 2023, and any CERT-In reporting obligations.
2. Contractual duty to inform the affected restaurant client (expected to be the Data Fiduciary).
3. Wording and approval of any communication.
4. Whether evidence should be preserved further before any history rewrite.

## 9. Closure criteria

The incident may be closed only when **all** of the following have evidence:

- [ ] Old keys verified as rejected; new keys installed and tested
- [ ] Archives removed from the current tree and pushed
- [ ] Git-history decision (MDR-11) taken and, if chosen, executed and verified
- [ ] SR-02 and SR-03 fixed, tested and deployed
- [ ] Access review completed and recorded
- [ ] Counsel's assessment recorded; any required notifications made with approval
- [ ] Post-incident review held; prevention actions assigned
- [ ] Managing Partner closure approval

## 10. Closure approval

| Role | Name | Decision | Date | Signature |
|---|---|---|---|---|
| Incident Lead | [MCR] | | | |
| Managing Partner | [MCR] | | | |
| Counsel (advice recorded) | [LGR] | | | |
