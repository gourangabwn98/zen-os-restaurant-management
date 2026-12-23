# eZentix Labs LLP — Executive Business Summary

> **DRAFT — MANAGEMENT APPROVAL REQUIRED.** Statements marked [MCR] need management confirmation, [LGR] legal review, [NVE] cannot be verified from available evidence, [TBD] to be supplied.

| Field | Value |
|---|---|
| Document ID | EZL-EXS-01 |
| Document title | Executive Business Summary |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Reviewer | Technical Lead |
| Approver | Designated Partners [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | Quarterly |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

## 1. Who eZentix Labs LLP is

eZentix Labs LLP is an Indian IT software development and technology company (website: https://www.ezentix.com). Its registration particulars (LLPIN, GSTIN, PAN, registered office, Designated Partners) are not recorded in the evidence available [TBD] and must be verified [LGR].

## 2. What Zen OS is

**Zen OS is a software product of eZentix Labs LLP** — not the company. It is a restaurant operations platform. For one restaurant outlet per deployment, it provides:
- QR table ordering
- waiter and admin ordering
- a live kitchen display
- printed kitchen tickets (KOTs) and bills
- payments by cash, UPI, or the PhonePe gateway (through the restaurant's own merchant account)
- menu, table, inventory and staff management
- home delivery with riders

Production deployment status of individual features is not verified, because deployed versions are not recorded.

## 3. Business model

| Element | Status |
|---|---|
| Zen OS for restaurants: setup, operation, updates | Operating, with one evidenced client; commercial terms not approved [MCR] |
| Customisation for clients | Evidenced (one documented change round) |
| Implementation: on-site printing setup, training | Practised; fees not set [MCR] |
| Custom development for other clients | Not evidenced [NVE] [MCR] |
| Pricing, subscription/licence model, support tiers, hardware resale | **Not approved** [MCR] |
| Diner payments | Go directly to the restaurant's own payment account; eZentix Labs LLP holds no diner funds [LGR to confirm regulatory position] |

## 4. Organisation

The evidence shows **one technical owner** doing almost all engineering work: 166 of 174 commits are by one author identity. That is a significant key-person risk. All other roles are proposed and not yet staffed [MCR]:
- Managing Partner
- Product Owner
- Project Manager
- QA Engineer
- Customer Support
- Finance & Administration
- Sales & Business Development

## 5. Products and services at a glance

| Offering | What the client gets |
|---|---|
| Zen OS deployment | Configured apps for owner/manager, waiters, kitchen, diners and riders; printing at the outlet |
| Implementation | Data setup, QR codes, printer installation, staff training, go-live support |
| Support | Phone, WhatsApp, email, in-app form; severity levels defined; response targets not approved [MCR] |
| Change requests | Assessed, priced and approved before work |

## 6. Business workflow and customer lifecycle

**Lead → qualification → demo → signed requirements → approved quotation → signed agreement and advance → onboarding → development/configuration → QA → client acceptance → deployment → training → handover → billing → support → renewal, change or offboarding.**

Each stage has an owner, a procedure (24 SOPs), a template (27) and an approval point (17 approval types). The handbook (Chapter 4) has the full workflow.

## 7. Technology overview

| Area | Summary |
|---|---|
| Backend | Node.js, Express, MongoDB, Socket.IO; the only backend |
| Web apps | Admin/POS, customer, waiter, kitchen (React, installable as apps) |
| Mobile | Delivery rider app (React Native) |
| On-site | Windows print service for thermal printers |
| Integrations | PhonePe, UPI link, Firebase, Twilio/MSG91, Cloudinary, Google, OCR |
| Strengths | Server-enforced prices, statuses, payments, roles and stock; payment marked paid only on verified gateway result; duplicate-proof printing |
| Gaps | No CI, no release tags, no staging, no monitoring; backups unverified |

## 8. Management controls

- Approval authority matrix: 17 approval types, each with a named approving role.
- Responsibility matrix: 46 activities, each with exactly one accountable role.
- Registers: decisions (30, none formally decided), risks (18; 5 High).
- Monthly management review checklist; KPI framework (measure first, then set targets).
- Document control: IDs, versions, classification, annual review.

## 9. Security posture

- **Product rules are strong.** Pricing, status and payment rules are enforced on the server, and the kitchen view excludes diner personal data.
- **Platform hygiene is weak.**
  - Legacy real-time events still send order data to unauthenticated connections.
  - An unauthenticated test route can send WhatsApp messages.
  - There are no security headers or rate limits.
  - Tokens are long-lived.
- **An open security incident.** The source repository was publicly visible and contained committed credentials for printing devices and some diner contact details.
  - Visibility has since been made **private** (verified).
  - The credentials are **reported** revoked (verification pending).
  - The material remains in repository history.
  - Third-party copies cannot be excluded.
  - Legal assessment is pending.
  - **The incident is not closed.**

## 10. Pending management decisions (top 10 of 30)

| ID | Decision |
|---|---|
| MDR-26 | Incident closure criteria and approval |
| MDR-11 | Removal of exposed material from repository history |
| MDR-12 | Backup and recovery policy (backup status unknown) |
| MDR-01 / 02 | Verify legal identity; confirm Zen OS IP ownership [LGR] |
| MDR-03 | Team roster and role holders |
| MDR-04 | Pricing and discounts |
| MDR-05 | Support tiers, hours, response targets |
| MDR-08 | Client A contract status |
| MDR-22 | Adopt this documentation package |
| MDR-30 | Store Confidential documents in a controlled repository |

Full list: `final-package/management/MGT-03-Management-Decision-Register.md`.

## 11. Legal review requirements [LGR]

1. Company registration particulars.
2. Zen OS IP ownership and trademark.
3. Assessment of the personal-data exposure and any notification duties.
4. Client agreement, SLA and data-processing terms.
5. Customer-app Terms, Privacy and Refund pages.
6. Code licence notice.
7. Data-retention periods.
8. GST invoicing, with a Chartered Accountant.
9. Contractor agreements.
10. Payments regulatory position.
11. Employment documentation and statutory registrations.

## 12. Current limitations

- **Product:**
  - one outlet per deployment
  - internet required (offline mode not offered)
  - Windows PC needed for printing
  - no automatic refunds
  - no aggregator, accounting or card-terminal integration
  - no feature tiers
- **Business:**
  - no approved pricing, agreements, support targets or team roster
  - one key person
  - no CI, monitoring or verified backups

## 13. Future business priorities (planning targets [MCR])

1. **Next 14 days:** finish the incident.
   - Verify the key revocation.
   - Remove the exposed material.
   - Fix the two weaknesses.
   - Get legal assessment.
   - Confirm backups.
2. **By day 30:** foundations.
   - Legal identity and IP.
   - Adopt this package.
   - Roles.
   - Pricing and support policy.
   - Company-owned repository and accounts.
   - CI and release tagging.
3. **By day 90:** operating discipline.
   - Requirements and change control.
   - QA and release sign-off.
   - Central support log.
   - Monitoring and restore tests.
   - Staging.
   - Commercial processes.
4. **Afterwards:** growth.
   - Hiring.
   - Contractor process.
   - Customer success.
   - KPI dashboard.

## 14. Where to read more

- Primary reference: `FINAL-BUSINESS-OPERATIONS-HANDBOOK.md`
- Detailed documents: `final-package/` (SOPs, policies, templates, management, Zen OS)
- Orientation for a new team member or AI assistant: `START-HERE-FOR-NEW-CLAUDE.md`
