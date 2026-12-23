# MGT-03 — Management Decision Register

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-MGT-03 |
| Document title | Management Decision Register |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Reviewer | Technical Lead |
| Approver | Designated Partners [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | Every management review until all decisions are closed |
| Classification | Confidential |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| Supersedes | `phase-2/05-management-decision-register.md` (kept unchanged as the historical record, with full option analysis) |

## 1. Rules

- This register **does not take decisions**. A decision is "Decided" only when an approver, date and record are entered.
- Status values: **Open** · **Partially decided** · **Actioned — approval record pending** (an action was taken and verified, but no formal decision record exists) · **Decided** · **Deferred**.
- Detailed options for MDR-01 to MDR-25 are in the Phase 2 register (linked above).

## 2. Status summary

| Status | Count |
|---|---|
| Open | 27 |
| Partially decided | 2 (MDR-01, MDR-02) |
| Actioned — approval record pending | 1 (MDR-23) |
| Decided | 0 |
| **Total** | **30** |

## 3. Register

| ID | Decision | Why it matters | Options / recommendation (evidence-based only) | Risk of delay | Approver | Supporting evidence | Status | Approval date | Notes |
|---|---|---|---|---|---|---|---|---|---|
| MDR-01 | Verify eZentix Labs LLP's registration particulars (LLPIN, GSTIN, PAN, registered office, Designated Partners) | Contracts, invoices, in-app identity | Verify with counsel/CA [LGR]; then fix in-app company name (VG-12) | Wrong party on contracts | Designated Partners | Management instruction (names); `admin/src/pages/admin/HelpPage.jsx` shows an incorrect name | Partially decided (names confirmed; particulars [TBD]) | | |
| MDR-02 | Zen OS name and IP ownership; trademark; legacy internal names | Licensing, enforcement, investment | Counsel confirms copyright ownership incl. both git author identities [LGR] | Ownership disputes | Designated Partners | `git shortlog`; backend `ISC` licence, no LICENSE | Partially decided (product name confirmed) | | |
| MDR-03 | Team roster, role holders, reporting lines, break-glass holder | Every approval depends on it | Complete position register | Key-person risk persists | Designated Partners | Commit history (one primary contributor) | Open | | |
| MDR-04 | Price list, rate card, margin floor, discount limits, milestones | Consistent quoting | No evidence base for values | Margin leakage | Designated Partners | Draft placeholders outside repo only | Open | | |
| MDR-05 | Support tiers, hours, after-hours SEV-1 cover, targets | Client obligations | Do not commit targets before tracking/monitoring exist | Clients assume 24×7 | Managing Partner | VG-40 | Open | | |
| MDR-06 | CRM, project tracker, help-desk tools | Visibility of pipeline, delivery, support | Simplest usable tool; interim support log now | No visibility | Managing Partner | No tooling evidence | Open | | |
| MDR-07 | Accounting system, invoice numbering, GST treatment | Compliance, cash flow | CA-reviewed process [LGR] | Compliance exposure | Managing Partner | VG-47 | Open | | |
| MDR-08 | Client A contract, scope and acceptance status; four open product questions (ORD-01, EMP-02, INV-02, AUD-01) | Only evidenced live client | Confirm contract first | Uncontracted delivery | Managing Partner | `docs/HOTEL_KHOAI_CHANGE_ROUND.md` | Open | | |
| MDR-09 | Offline mode as a commercial feature | Misrepresentation risk | Not offered until approved scope is built and tested (evidence: partial build, sync not approved) | Informal promises | Managing Partner | `docs/system-design/00` §8 | Open | | |
| MDR-10 | Company GitHub organisation and repository ownership | Control of IP | Company organisation (collaboration audit) | IP on a personal account | Designated Partners | Remote URL | Open | | |
| MDR-11 | Remediation of committed credentials/data, including git history | Exposure persists in history | Options: rotate + remove from tree; + history rewrite; + fresh repository. Decide after evidence and counsel | Data and keys remain retrievable | Managing Partner + counsel | MGT-10 | Open (keys reported revoked; archive deletion not committed) | | |
| MDR-12 | Backup/DR policy (frequency, retention, RPO/RTO, restore tests) | Recoverability | Confirm a verified backup immediately | Data loss | Managing Partner | Backups [NVE] | Open | | |
| MDR-13 | Staging environment and its cost | Safe testing, demos, contractors | Approve (collaboration audit) | Testing on production | Managing Partner | VG-34 | Open | | |
| MDR-14 | Production monitoring owner and alert route | Outages found by clients | Technical Lead owns | Unmeasured outages | Managing Partner | No monitoring config | Open | | |
| MDR-15 | Client onboarding and offboarding approval | Account and data handling | Approve SOP-02 and SOP-23 | Inconsistent handling | Managing Partner | VG-25, VG-51 | Open | | |
| MDR-16 | Data retention and deletion periods | Legal obligations | Counsel and CA advise [LGR] | Over-retention or loss | Designated Partners | All periods [MCR] | Open | | |
| MDR-17 | Contractor legal pack; whether/when to engage contractors | IP ownership | No engagement before legal pack, private isolated repos, staging | IP and exposure risk | Designated Partners | Collaboration audit | Open | | |
| MDR-18 | Service catalogue and product positioning (single outlet per deployment) | Sales scope | Disclose one-outlet constraint | Overselling | Designated Partners | `CLAUDE.md` rule 1 | Open | | |
| MDR-19 | Sell Zen OS in tiers? Build entitlement enforcement? | Tiers unenforceable today | [MCR] | Low until marketed | Managing Partner | VG-20 | Open | | |
| MDR-20 | Hardware resale and certified hardware list | Support scope, liability | [MCR] | Unbounded hardware support | Managing Partner | print-service README | Open | | |
| MDR-21 | Business hours, response/notice periods, reporting cadence, operational defaults | Phase 1 stated these without approval | Approve or amend defaults | Unapproved commitments | Managing Partner | Audit AUD-05, AUD-19 | Open | | |
| MDR-22 | Adopt the documentation package; appoint document owners | Nothing in force until approved | Approve document control first | No authoritative rules | Designated Partners | This package | Open | | |
| MDR-23 | Repository visibility | Public exposure | Make private | — | Managing Partner | Verified PRIVATE on 2026-12-16 | **Actioned — approval record pending** (who/when/why [MCR]) | | Management-reported action; state independently verified |
| MDR-24 | Production smoke-test method | Real test orders distort stock/revenue | Read-only checks, or agreed reversible procedure with client consent | Unverified releases or distorted data | Managing Partner | `CLAUDE.md` inventory rules | Open | | |
| MDR-25 | Refund policy and approval authority | No automatic refund in product | Separate client-fee refunds from diner refunds (restaurant's own account) | Disputes | Managing Partner | `services/paymentService.js`, `payFirstService.js` | Open | | |
| MDR-26 | Closure of incident INC-2026-001 | Incident remains open | Close only when MGT-10 §9 criteria have evidence | Unresolved exposure | Managing Partner | MGT-10 | Open | | New in Phase 3 |
| MDR-27 | Company vision and mission statements | Handbook Chapter 1 placeholders | [MCR] | Unclear direction | Designated Partners | None in repository | Open | | New in Phase 3 |
| MDR-28 | eZentix Labs LLP's own attendance, working hours and leave policy | Handbook Chapter 12 placeholders (Zen OS's attendance module is a product feature for restaurant clients, not company policy) | [MCR] [LGR] | Inconsistent HR practice | Designated Partners | None in repository | Open | | New in Phase 3 |
| MDR-29 | Approved AI tools list (what company code and data may be shared with) | Confidentiality, IP | [MCR] | Uncontrolled disclosure | Managing Partner | Repository uses AI review agents (`.claude/agents/`) | Open | | New in Phase 3 |
| MDR-30 | Controlled document repository location for Confidential/Restricted documents | These documents currently sit untracked inside the product repository folder | Store outside the product repository [MCR] | Accidental commit/publication | Managing Partner | `git status` shows `business-documentation/` untracked | Open | | New in Phase 3 |
