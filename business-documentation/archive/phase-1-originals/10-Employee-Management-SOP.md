# 10 — Employee Management SOP (Onboarding & Offboarding)

| Field | Value |
|---|---|
| Document ID | EZL-BOD-10 |
| Version | 0.1 (Draft) |
| Owner | Finance & Administration (HR) with CTO (IT access) |
| Approver | Designated Partners |
| Applies to | Employees, interns, contractors and consultants |
| Related | [03 Policies](03-Departmental-Policies.md) · [15 Security](15-Security-and-Deployment-Policy.md) · [16 Performance](16-Performance-and-KPI-Framework.md) · `docs/developer-collaboration-audit/CONTRACTOR_ONBOARDING_CHECKLIST.md` |

> ⚖ **Legal review required** for employment contracts, statutory registrations (PF, ESI, professional tax, as applicable), Shops & Establishments registration, POSH obligations and contractor agreements.

## 1. Purpose

Every person who joins or leaves eZentix Labs is set up, given access, and removed in the same controlled, auditable way, so that company IP, client data and systems stay protected.

## 2. Current state (evidence)

| Item | Evidence | Status |
|---|---|---|
| Contractor onboarding checklist (NDA, IP assignment, access register, least privilege) | `docs/developer-collaboration-audit/CONTRACTOR_ONBOARDING_CHECKLIST.md`, `FINAL_CTO_RECOMMENDATION.md` §9–10 | Partially Implemented (designed, not evidenced as executed) |
| Employee onboarding / HR process | None | Not Verifiable **[MCR]** |
| Access register | Recommended in the audits; not found | Not Implemented |

## 3. Employee onboarding SOP

### 3.1 Before day 1 (pre-joining)

| # | Step | Owner | Record |
|---|---|---|---|
| 1 | Approved hiring request (role, budget, manager) | Partner | Approval |
| 2 | Offer letter issued and accepted | Admin | Signed offer |
| 3 | Identity, address and education verification; previous employment check | Admin | Verification file |
| 4 | Employment agreement signed, including **confidentiality, IP assignment of work product, acceptable use and AI-tool clauses** ⚖ | Admin | Signed agreement |
| 5 | NDA signed (if not inside the agreement) | Admin | Signed NDA |
| 6 | Laptop prepared: OS updated, full-disk encryption, screen lock, antivirus, password manager | CTO | Asset register entry |
| 7 | Company email account created | CTO | Access register |

### 3.2 Day 1

| # | Step | Owner |
|---|---|---|
| 1 | Welcome and introduction to the team and organisation (Document 09) | Manager |
| 2 | Policy briefing: Documents 03, 07, 15; signed acknowledgement | Admin |
| 3 | 2FA enabled on every account given | CTO |
| 4 | Payroll and statutory details collected | Finance |

### 3.3 Access provisioning (least privilege, role-based)

| Access | Developer | QA | Sales / Marketing | Support | Finance |
|---|---|---|---|---|---|
| Company email / chat | ✅ | ✅ | ✅ | ✅ | ✅ |
| GitHub organisation (repos as needed, PR-only) | ✅ | Read | — | — | — |
| Staging environment | ✅ | ✅ | Demo login | ✅ | — |
| Production hosting / database consoles | — (CTO only) | — | — | — | — |
| Production admin of client deployments | — | — | — | Support account, if contract allows | — |
| Third-party dashboards (PhonePe, Firebase, Twilio, Cloudinary) | — (CTO only) | — | — | — | Billing view only |
| CRM | — | — | ✅ | ✅ | Read |
| Accounting system | — | — | — | — | ✅ |

Every grant is recorded in the **access register**: person, system, level, granted by, date, review date.

### 3.4 First 30 / 60 / 90 days

| Period | Goal | Developer example |
|---|---|---|
| Days 1–30 | Learn | Read `CLAUDE.md`, `docs/system-design/00–12`; run all tests and builds locally; fix one small defect via PR |
| Days 31–60 | Contribute | Own a small feature end to end with tests |
| Days 61–90 | Independent | Own a module area; take part in on-call or support rota |

A probation review takes place at **[MCR]** days (Document 16 §3).

## 4. Employee offboarding SOP

### 4.1 Trigger and timing

| Exit type | Access removal |
|---|---|
| Resignation / contract end | On the last working day, at end of day |
| Termination for cause | Immediately, before or during the termination meeting |
| Role change | Remove access the new role doesn't need, within 1 business day |

### 4.2 Checklist

| # | Step | Owner | Done |
|---|---|---|---|
| 1 | Knowledge transfer: open work handed over, documentation updated, all code pushed to company repos | Manager | ☐ |
| 2 | Remove from GitHub organisation; confirm no private forks of company repos | CTO | ☐ |
| 3 | Disable email (forward / auto-reply as decided); remove from chat, CRM, tracker and shared drives | CTO / Admin | ☐ |
| 4 | Revoke staging and production logins; revoke printer-device keys or API keys they created | CTO | ☐ |
| 5 | **Rotate any shared secret the person could have seen** (hosting, database, gateway, `JWT_SECRET` if they held admin tokens) | CTO | ☐ |
| 6 | Remove any staff accounts they held inside client Zen OS deployments | Support | ☐ |
| 7 | Recover company assets: laptop, test phones, test printers, ID card | Admin | ☐ |
| 8 | Signed declaration of return/deletion of company and client data | Admin | ☐ |
| 9 | Exit interview | Manager | ☐ |
| 10 | Full and final settlement; experience/relieving letter | Finance | ☐ |
| 11 | Access register closed; audit logs reviewed for last activity | CTO | ☐ |
| 12 | Clients informed of a contact change where relevant | PM | ☐ |

**Note on Zen OS staff tokens:** user tokens in Zen OS are long-lived and cannot be centrally revoked in cloud mode (`docs/system-design/22-…` R-05). Deactivating a user blocks REST access but not existing socket sessions (R-04). Until that is fixed, offboarding someone who held a production admin token should include rotating `JWT_SECRET`, which signs everyone out.

## 5. Contractors and consultants

Follow `docs/developer-collaboration-audit/CONTRACTOR_ONBOARDING_CHECKLIST.md` and `FINAL_CTO_RECOMMENDATION.md` §9–10. Essentials:

1. Verify identity → NDA → brief → services agreement with written IP assignment, confidentiality, AI-tool clause, no subcontracting and a data clause ⚖ → only then grant access.
2. Contractors work in their own company-owned repository against written contracts and a staging API. **No access to the core repository or production.**
3. Pay on accepted milestones.
4. Offboard with the same checklist as §4.2, plus a signed IP-assignment confirmation before the final invoice is paid.

## 6. Records

Personnel files, signed agreements, NDAs, policy acknowledgements and the access register are kept confidential and retained for **[MCR]** years after exit. ⚖
