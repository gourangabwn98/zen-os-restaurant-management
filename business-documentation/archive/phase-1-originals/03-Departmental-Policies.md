# 03 — Departmental Do's & Don'ts

| Field | Value |
|---|---|
| Document ID | EZL-BOD-03 |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Approver | Designated Partners |
| Applies to | All partners, employees, interns and contractors of eZentix Labs LLP |
| Related | [02 Roles](02-Roles-and-Responsibilities.md) · [07 Communication](07-Communication-and-Reporting-Policy.md) · [15 Security](15-Security-and-Deployment-Policy.md) |

## 1. Purpose

These are practical, enforceable rules of conduct for each department, plus company-wide rules on communication, security, confidentiality and professional conduct. Where a rule exists because of a real past incident or a known risk in this repository, the reason is given.

## 2. Company-wide rules (apply to everyone)

### 2.1 Communication

| Do | Don't |
|---|---|
| Use official channels for client communication: company email and the company WhatsApp Business number **[MCR]** | Use personal phone numbers or personal email for client commitments |
| Confirm every verbal client decision in writing within 24 hours | Rely on a phone call as the record of a scope or price change |
| Reply to internal messages within the working day, and to client messages within the SLA in Document 07 | Leave a client message unacknowledged overnight |
| Escalate early (Document 07 §6) | Hide delays or defects |

### 2.2 Security

| Do | Don't |
|---|---|
| Use 2FA on GitHub, email, hosting, Firebase, PhonePe and payment dashboards | Share a login between people |
| Keep secrets only in `.env` files and the company password vault | Commit secrets, `.env` files, keystores or archives containing them. This has already happened once: printer keys and client data sit inside committed zips (`docs/system-design/22-…` R-01) |
| Lock your screen; use full-disk encryption on laptops | Screen-share a folder holding client data or `.env` files (risk R22) |
| Report a suspected leak to the CTO immediately | Try to quietly "fix" a leak without reporting it |

### 2.3 Confidentiality

| Do | Don't |
|---|---|
| Treat client data, source code, pricing, audits and this pack as confidential | Paste source code, client data or credentials into public AI tools, forums or unapproved services |
| Use synthetic data in demos, screenshots and contractor environments | Use real customer names or phones in demos or test fixtures |
| Refer to clients by code in shared documents | Name clients in marketing without written consent |

### 2.4 Professional conduct

- Be punctual for client meetings and on-site visits. Notify the client at least 2 hours ahead if you will be late or must reschedule.
- Dress and behave appropriately on client premises. Restaurant visits happen during live service, so do not disrupt operations.
- No harassment, discrimination or abusive language, internally or with clients. Report concerns to a Partner. ⚖ Legal review required: a POSH (Prevention of Sexual Harassment) policy and Internal Committee may be statutorily required depending on headcount.
- Declare conflicts of interest (side projects for competitors or clients).
- Company assets (laptops, test printers, demo phones) are returned on exit.

## 3. Management

| Do | Don't |
|---|---|
| Approve policies, prices and contracts in writing | Give verbal approvals that leave no record |
| Hold the monthly management review (Document 07) | Make roadmap promises to clients that bypass the CTO |
| Hold break-glass access to production and key accounts | Hold no access at all, leaving the company dependent on one engineer |
| Keep business-critical accounts (GitHub, domain, hosting, Atlas, Firebase, PhonePe partner, Apple/Google developer) in the LLP's name | Keep company assets on personal accounts. Today the repository sits on a personal GitHub account |

## 4. Marketing

| Do | Don't |
|---|---|
| Market only features marked Shipped by the CTO | Advertise roadmap items (card terminals, aggregator integration, accounting sync, multi-outlet dashboard, a full offline mode) as available |
| Say "Card payments are handled by PhonePe's hosted checkout. We never see card details." | Claim "PCI-DSS certified/compliant" without an attestation |
| Get written consent before using a client's name, logo or testimonial | Publish screenshots containing real orders, customer names or phones |
| Track the lead source on every enquiry | Buy contact lists or send bulk messages without consent and DLT compliance |
| Use one consistent company name (see gap G-01) | Mix "eZentix Labs", "CharubalaInc LLP", "Zen OS" and "Sohoj" inconsistently in public material |

## 5. Sales

| Do | Don't |
|---|---|
| Qualify before demoing: outlets, budget, decision-maker, timeline, internet and PC availability at the outlet | Demo on a client's live deployment, or show another client's data |
| Quote only from the approved price list and template | Offer free customisation to close a deal |
| Disclose system limits up front: one outlet per deployment, internet required in cloud mode, a Windows PC needed for printing | Let the client discover a limit after signing |
| Hand over every signed deal to the PM with the requirement document and quote | Start informal work before the agreement and advance |
| Log every interaction in the CRM **[MCR tool]** | Keep deal information only in personal chat |

## 6. Development

| Do | Don't |
|---|---|
| Follow `CLAUDE.md` and the Developer SOP (Document 11) | Hardcode status, type or payment strings. Import the canonical enums (CLAUDE.md "single most important gotcha") |
| Branch from `dev`, open a pull request, get a review | Push directly to `main` or force-push shared branches |
| Write and run tests; keep the build green | Merge with failing tests or lint errors "to fix later" |
| Keep business rules server-side (price, status, payment, role, stock) | Trust values sent from a client app |
| Use staging with synthetic data | Debug on production data without CTO approval and a logged reason |
| Write meaningful commit messages | Write messages like "fixed", "test", "inv" (seen frequently in current history) |

## 7. QA

| Do | Don't |
|---|---|
| Test against written acceptance criteria | Pass a feature because "it looks fine" |
| Log every defect with steps, expected and actual results, environment, severity and evidence | Report defects only verbally or in chat |
| Re-test fixes and run regression on affected flows (orders, payment, KOT/printing, inventory) | Close a defect you have not re-verified |
| Block a release with an open Critical or High defect | Approve under schedule pressure without recording the risk acceptance |
| Use synthetic test data and test payment sandboxes | Run tests against a live client's payment account |

## 8. Project Management

| Do | Don't |
|---|---|
| Keep one tracker per project, updated at least daily during active work | Track scope in scattered chats |
| Record every change request with its impact and approval before work starts | Accept "small" additions without logging them |
| Send a weekly status report to the client | Report only when something goes wrong |
| Record client decisions with an owner and due date. Client A's open decisions (ORD-01, EMP-02, INV-02, AUD-01) had neither | Leave decisions open-ended |
| Close projects formally with a handover and closure report | Let projects drift into unpaid support |

## 9. Finance

| Do | Don't |
|---|---|
| Raise GST-compliant invoices against signed agreements and milestones | Invoice without a contract reference |
| Follow up overdue invoices on a fixed schedule (Document 05 §9) | Let receivables age silently |
| Pay recurring vendors (hosting, SMS, domains, Apple/Google) on time and track renewals | Let a domain, SSL certificate or hosting plan expire on a live client |
| Keep the contract and renewal register current | Store contracts only in email |
| Record pass-through costs (SMS, PhonePe MDR) separately from revenue | Mix client pass-through costs into company income |

## 10. Customer Support

| Do | Don't |
|---|---|
| Log every client contact as a ticket with a priority | Fix things "off the books" |
| Acknowledge within the response time for the priority (Document 14) | Promise a fix date before a developer has assessed the issue |
| Verify the caller's identity before changing anything on an account | Ask for or accept a user's OTP, PIN or password |
| Give the documented workaround first, such as paper KOT while printing is down | Restart services or change production settings without authorisation |
| Close the ticket only after the client confirms the fix | Close tickets silently |

## 11. Breach of policy

Breaches are handled proportionately: coaching, then a written warning, then disciplinary action up to termination or contract termination. A deliberate leak of code, credentials or client data is treated as gross misconduct. ⚖ Legal review required: the disciplinary procedure must align with employment contracts, the standing orders that apply (if any), and state Shops & Establishments law.

## 12. Acknowledgement

Every team member signs that they have read and will follow this document, at onboarding and after each major revision.

| Name | Role | Version read | Date | Signature |
|---|---|---|---|---|
| | | | | |
