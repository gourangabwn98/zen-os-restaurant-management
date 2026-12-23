# START HERE — Handover Guide for a New Claude Account (or Any New AI Assistant)

| Field | Value |
|---|---|
| Document ID | EZL-START-01 |
| Document title | Handover Guide for a New AI Assistant |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Classification | Confidential |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

Read this whole page first. It tells you what is known, what is not, where everything is, and how you must behave.

## 1. Identity (authoritative)

| | |
|---|---|
| **Company** | **eZentix Labs LLP**, an Indian IT software development and technology company. Website: https://www.ezentix.com |
| **Product** | **Zen OS**, a restaurant operations platform. Zen OS is a product **of** eZentix Labs LLP |
| **Rule** | Zen OS is **never** the company. Agreements, quotations, invoices and policies name eZentix Labs LLP; software features, licensing, implementation and support refer to Zen OS |

You may meet other names inside the code: older internal package and executable names, an earlier restaurant brand, and a different company name on the admin Help page. These are historical or erroneous. Do not use them as the company or product name. The wrong company name is recorded only as audit evidence (`phase-2/01`, AUD-02).

## 2. Project context

- This documentation lives in `business-documentation/` inside the Zen OS source repository (`Restaurant-Management-System/`). It is **untracked by git** and contains Confidential and Restricted material. Do not commit or push it unless management has decided where it should live (MDR-30).
- Engineering rules for the code are in the repository's **`CLAUDE.md`**. That file is authoritative for code; this package is authoritative for business operations.
- Three documentation phases were completed:
  1. **Phase 1** (archived): first business documentation pack.
  2. **Phase 2:** audit, validated gap register, security plan, decision register.
  3. **Final consolidation:** this package.
- **There is no further documentation phase.** Keep the package current through document control instead (SOP-24).

## 3. Folder structure

```
business-documentation/
├── README.md                              navigation
├── START-HERE-FOR-NEW-CLAUDE.md           this guide
├── EXECUTIVE-BUSINESS-SUMMARY.md          short overview of company and product
├── FINAL-BUSINESS-OPERATIONS-HANDBOOK.md  PRIMARY business reference (16 chapters)
├── final-package/
│   ├── sops/          24 SOPs
│   ├── policies/      15 policies (all draft)
│   ├── templates/     27 templates
│   ├── management/    RACI, org model, decisions, approvals, KPIs, risks, reviews, 30/60/90 plan, incident status
│   └── zen-os/        12 Zen OS product documents
├── phase-2/           Phase 2 audit (historical; unchanged)
├── phase-2a/          record of actions between Phase 2 and the final package
├── archive/
│   ├── phase-1-originals/   original Phase 1 documents
│   └── phase-2-originals/   integrity manifest for phase-2/
└── diagrams/          leftover: a diagram open in an editor plus its lock file (see archive/README.md)
```

## 4. Where to find things

| Need | Location |
|---|---|
| Primary business reference | [FINAL-BUSINESS-OPERATIONS-HANDBOOK.md](FINAL-BUSINESS-OPERATIONS-HANDBOOK.md) |
| Quick overview | [EXECUTIVE-BUSINESS-SUMMARY.md](EXECUTIVE-BUSINESS-SUMMARY.md) |
| How to do a task (SOPs) | [final-package/sops/](final-package/sops/README.md) |
| Rules (policies) | [final-package/policies/](final-package/policies/README.md) |
| Forms and checklists | [final-package/templates/](final-package/templates/README.md) |
| Who approves / who is accountable | [MGT-04](final-package/management/MGT-04-Approval-Authority-Matrix.md), [MGT-01](final-package/management/MGT-01-Final-RACI-Matrix.md) |
| Open decisions | [MGT-03](final-package/management/MGT-03-Management-Decision-Register.md) |
| Risks | [MGT-06](final-package/management/MGT-06-Risk-Register.md) |
| Security incident status (Restricted) | [MGT-10](final-package/management/MGT-10-Incident-Status-Report-INC-2026-001.md) |
| Security detail and incident checklist | [phase-2/03](phase-2/03-security-remediation-plan.md), [phase-2/04](phase-2/04-security-incident-response-checklist.md) |
| Detailed gap register (52 gaps) | [phase-2/02](phase-2/02-validated-gap-register.md) |
| Zen OS product documentation | [final-package/zen-os/](final-package/zen-os/README.md) |
| Technical architecture detail | Repository `docs/system-design/` and `CLAUDE.md` |

## 5. Known facts (verified in the repository)

- Zen OS consists of:
  - one Node.js backend and one MongoDB database per restaurant outlet
  - admin, customer, waiter and kitchen web apps
  - a React Native delivery-rider app
  - a Windows print service
  - a partially built Offline Edition
- Roles in code: admin, manager, waiter, chef, inventory_manager, delivery, customer. There is no public staff sign-up.
- Payments: cash; UPI deep link with manual verification; PhonePe marks an order paid only on a checksum-verified success. There is **no automatic refund**.
- There is no CI pipeline, no release tags and no staging configuration. There are 74 backend test files; whether they pass on the current branch is not verified.
- Commit history: 166 of 174 commits are by one author identity, with 8 by a second identity, possibly the same person.
- One client deployment is evidenced ("Client A", named in internal repository docs; refer to it by code).
- **Security incident INC-2026-001:**
  - The repository was public; it was verified **private** on 2026-12-16.
  - Two printer keys and some diner contact fields were committed in archives. These remain in git history.
  - The key revocation is **management-reported, not verified**.
  - Third-party copies cannot be excluded.
  - Two related code weaknesses are unfixed.
  - **The incident is open.**

## 6. Unknown facts (do not guess)

- Registration particulars, Designated Partners, and the team roster
- Vision, mission and objectives
- Prices, rate card and discount limits
- Contracts with any client
- Support hours and response targets
- Accounting system and tools (CRM, tracker, help desk, password manager)
- Hosting accounts and the deployed versions
- Backup configuration
- Whether anyone accessed the exposed material
- IP ownership verification
- Attendance and leave policy for eZentix Labs LLP staff

## 7. Pending management decisions

There are 30 decisions, none formally decided, in [MGT-03](final-package/management/MGT-03-Management-Decision-Register.md). The most urgent are:
- MDR-26: incident closure
- MDR-11: history clean-up
- MDR-12: backups
- MDR-01 and MDR-02: legal identity and IP
- MDR-03: roles
- MDR-04: pricing
- MDR-05: support
- MDR-08: Client A contract
- MDR-22: adopting this package
- MDR-30: where Confidential documents live

## 8. Legal review requirements

Eleven items (L-1 to L-11) are listed in the [Executive Business Summary §11](EXECUTIVE-BUSINESS-SUMMARY.md#11-legal-review-requirements-lgr) and Handbook Chapter 16.3. Nothing marked [LGR] may be presented as legally settled.

## 9. Markers

| Marker | Meaning |
|---|---|
| [MCR] | Management Confirmation Required |
| [LGR] | Legal Review Required |
| [NVE] | Not Verifiable from existing evidence |
| [TBD] | To be supplied later |
| DRAFT — MANAGEMENT APPROVAL REQUIRED | Not in force |

## 10. Instructions for future AI assistants (mandatory)

1. **Never invent company information.** Registration details, people, clients, prices, financial figures, legal terms and commitments come only from management or verified evidence; otherwise use [TBD] or [MCR].
2. **Never treat Zen OS as the company.** The company is eZentix Labs LLP.
3. **Never expose customer personal data or credentials.** Refer to them by type and location only. Never copy them into documents, chats, commits or exports.
4. **Never claim a task is completed without evidence.** "Reported" is not "verified": record the evidence (command output, screenshot, signed record).
5. **Never modify production systems without explicit authorization.** This includes repository settings, keys, databases, hosting and git history.
6. **Use the Master Business Operations Handbook as the primary business reference.**
7. **Use original detailed documents as supporting evidence:** `phase-2/`, `archive/`, the repository `docs/` and `CLAUDE.md`.
8. **Preserve historical findings and decision records.** Archive; never delete or rewrite them.
9. **Distinguish verified facts from assumptions and proposals.** Use the status labels and markers above.
10. **Ask management before finalizing any unapproved policy or commercial commitment.**

Additional practical rules:
- When you verify something new, update the relevant register (MGT-03, MGT-06, MGT-10) with date and evidence, following SOP-24.
- Keep the incident documents Restricted. Do not include incident evidence in public-facing material.
- The `business-documentation/` folder is inside a code repository. Never stage it for commit without a management decision.
