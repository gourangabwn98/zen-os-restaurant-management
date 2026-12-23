# 08 — Customer Agreement & Handover Checklist

| Field | Value |
|---|---|
| Document ID | EZL-BOD-08 |
| Version | 0.1 (Draft) |
| Owner | CEO / Managing Partner (agreement) · CTO + PM (handover) |
| Approver | Designated Partners |
| Template | [templates/HANDOVER-CHECKLIST.md](templates/HANDOVER-CHECKLIST.md) |
| Related | [04 CRD](04-Customer-Requirement-Document.md) · [05 Pricing](05-Pricing-and-Quotation-Policy.md) · [15 Security](15-Security-and-Deployment-Policy.md) |

> ⚖ **Legal review required.** Every clause outline in this document is a business blueprint for a qualified Indian legal professional to draft and approve. Do not use any wording here as a contract as it stands. The draft clause blueprints in `D:\Adds_cafe\business-docs\POS-Service-Legal-Mapping.md` (v0.1, outside the repo) are a further input to that review.

## 1. Purpose

This document lists what must be verified, agreed and signed before work starts, and what must be handed over before a project is closed. It covers both Zen OS subscriptions (Track P) and custom projects (Track C).

**Current state:** no signed client agreement template, SLA, data-processing addendum or handover record exists in the repository (**Not Implemented / Not Verifiable**). Client-side third-party onboarding is evidenced (PhonePe checklist).

## 2. Customer verification (before agreement)

| # | Check | Evidence kept | Owner |
|---|---|---|---|
| 1 | Legal entity exists and matches the name on the contract (GST portal, MCA for companies/LLPs) | Screenshot / printout | Sales |
| 2 | GSTIN valid and active | GST portal check | Finance |
| 3 | PAN of entity | Copy | Finance |
| 4 | Signatory is authorised (director/partner/proprietor, or a board/partner authorisation) | Authorisation copy | Sales |
| 5 | Business address and outlet address(es) | | Sales |
| 6 | Food business licence (FSSAI), where the client will print it on bills | Copy | Sales |
| 7 | Credit check / references for large projects **[MCR threshold]** | Notes | Finance |

## 3. Scope approval

- [ ] CRD v1.0 signed by the client (Document 04)
- [ ] Exclusions and assumptions acknowledged
- [ ] For Zen OS: system limits disclosed in writing (one outlet per deployment; internet needed in cloud mode; Windows PC required for printing; only Shipped features included)
- [ ] Acceptance criteria and UAT window agreed

## 4. Commercial approval

- [ ] Quotation accepted in writing (Document 05)
- [ ] Discount approvals recorded
- [ ] Payment milestones, billing cycle and late-payment terms agreed
- [ ] Pass-through costs and who pays them listed (MDR, SMS, domains, hardware)
- [ ] Advance invoice raised

## 5. Agreement — required clause areas ⚖

| Area | What the agreement must address | Notes from the evidence |
|---|---|---|
| Parties | Correct legal names, registration numbers, addresses | Resolve the eZentix Labs / CharubalaInc LLP naming first (gap G-01) |
| Scope | Reference to CRD version; change-request procedure | |
| Fees & payment | Milestones, subscription terms, taxes, late payment, suspension | Avoid abrupt suspension of live restaurant ordering |
| Term & termination | Term, renewal, notice periods, effect of termination, data export window | |
| Service levels | Uptime target (if any), measurement method, exclusions, service credits, support response times | An SLA cannot be measured until uptime monitoring exists (gap) |
| Client responsibilities | Internet, power, on-site PC, devices, staff account hygiene, KYC with the payment provider, DLT registration for SMS, fallback procedure during outages | |
| Third-party services | Dependency on PhonePe, Firebase, SMS providers, hosting; no liability for their outages | |
| Payments position | eZentix does not hold, settle or control client funds; the client's own merchant agreement governs payments | Current architecture keeps funds with the client's PhonePe account |
| Intellectual property | See §6 | |
| Confidentiality | Mutual; survives termination | |
| Data protection | See §7 | |
| Warranties & disclaimers | Defect warranty period; no guarantee for non-certified hardware | |
| Limitation of liability | Cap; exclusion of consequential loss; carve-outs | |
| Hardware (if sold) | Separate sale terms; manufacturer warranty pass-through | |
| Non-solicitation | Of staff, if wanted | |
| Dispute resolution | Governing law, jurisdiction or arbitration seat **[MCR]** | |
| Acceptance of online terms | If sold via a website: click-wrap with logged acceptance | |

## 6. Intellectual property considerations ⚖

| Scenario | Recommended default position **[MCR]** |
|---|---|
| **Zen OS (Track P)** | eZentix (or the IP-owning entity) retains all IP. The client receives a non-exclusive, non-transferable licence to use the service for the subscription term. **No source code is handed over** |
| **Client-specific customisation of Zen OS** | Remains part of the Zen OS platform (eZentix IP) unless the contract expressly says otherwise; the client gets a licence. Client logos and content remain client IP |
| **Custom project (Track C)** | Choose per contract: (a) full assignment of project-specific code to the client on final payment, with eZentix retaining pre-existing and generic components under a licence; or (b) eZentix retains IP and licenses it. State explicitly which applies |
| **Pre-existing IP and open-source** | Listed in a schedule. Open-source components remain under their own licences |
| **Contractor-written code** | eZentix must hold a written assignment from every contractor *before* it can license or assign that code to a client (Copyright Act 1957 s.17–19; see `docs/developer-collaboration-audit/IP_PROTECTION_REPORT.md`) |

Prerequisite actions already identified in the repository audits: declare the code proprietary (the backend `package.json` currently says `"license": "ISC"`, and there are no LICENSE files), move repositories to an organisation account owned by the IP-holding entity, and settle which LLP owns the IP.

## 7. Data protection (DPDP Act 2023) ⚖

| Topic | Recommended position |
|---|---|
| Roles | The client (restaurant) is the **Data Fiduciary** for diner and restaurant-staff data. eZentix is the **Data Processor**, acting on the client's instructions under a Data Processing Addendum (DPA) |
| Personal data processed by Zen OS | Diner name and phone on orders; delivery addresses; staff phone, address, photo, ID-proof, bank/UPI details (HR sub-document); attendance history |
| Safeguards to commit to (true today) | Role-based access; kitchen staff never see diner phone numbers (PII-stripped kitchen feed); payment card data never touches the system (PhonePe hosted page) |
| Safeguards to fix before committing | Remove the legacy socket events that send order PII to anonymous connections; rotate credentials in committed archives; define backups and retention (see Document 15 and the gap analysis) |
| Hosting region | Prefer an India region for the database **[MCR / Not Verifiable]** |
| Sub-processors | List them: hosting, database, Firebase (Google), Twilio/MSG91, Cloudinary, PhonePe |
| Breach notification | eZentix notifies the client without undue delay; timelines set by counsel |
| Return / deletion on exit | Export, then deletion schedule; statutory retention for tax records |

## 8. Payment terms checklist

- [ ] Advance received before work starts
- [ ] Milestone invoices tied to signed acceptance of each milestone
- [ ] Subscription billing date and method agreed
- [ ] Renewal and price-revision terms agreed
- [ ] Final payment due before source code or admin-credential handover (custom projects), unless the agreement says otherwise

## 9. Project handover

Use [templates/HANDOVER-CHECKLIST.md](templates/HANDOVER-CHECKLIST.md). Summary of what it covers:

### 9.1 Deployment information (give to the client)

| Item | Zen OS specifics |
|---|---|
| URLs | Customer ordering URL and QR base, admin URL, waiter URL, kitchen URL, API base URL |
| Hosting summary | Where each component runs and whose account it is in |
| On-site setup | Print-service PC, installed version, printer list (model, IP/USB, role), Windows share names |
| Configuration summary | GST, service charge, payment mode, edit window, business day end, menu times |
| Versions | Deployed commit SHA / release tag per component |
| Backup arrangement | What is backed up, how often, retention, how to request a restore |

### 9.2 Credentials transfer

| Rule | Detail |
|---|---|
| Channel | Password-manager share or the platform's own invite/ownership transfer. **Never** in email or chat in plain text |
| Admin accounts | The client's owner gets the admin login (phone-based OTP). eZentix keeps a separate support account only if the contract allows, and it is listed |
| Third-party accounts | Accounts in the client's name (PhonePe merchant, domain, app-store accounts) stay with the client; eZentix access is removed or documented |
| Printer device keys | Issued per print PC; listed by name (never the key itself) in the handover record |
| Secrets in eZentix-hosted environments (JWT secret, API keys) | Not handed over for Track P (eZentix operates the service). For Track C with full handover: transfer, then rotate |
| After transfer | Rotate any credential that eZentix staff saw during the project and that the client will now own |

### 9.3 Source code handover (Track C only, when the contract provides)

- [ ] Final payment received
- [ ] Repository transferred, or a tagged archive delivered, matching the deployed version
- [ ] No secrets, `.env` files, keystores, client data or other clients' material in the delivered code or its history
- [ ] Build and run instructions, environment-variable **names** list, dependency list with licences
- [ ] Architecture overview and API documentation
- [ ] Known issues and technical-debt list

### 9.4 Training and documentation

- [ ] Admin, waiter, kitchen and (if used) rider training done, with an attendance record
- [ ] User guides delivered (the admin app's in-app Help guides can be referenced)
- [ ] Outage fallback procedure (paper KOT, cash) given to the outlet manager

## 10. Support terms

- Support tier, channels, business hours and response times (Document 14)
- Warranty period and what it covers
- AMC / subscription coverage and exclusions (non-certified hardware, client network, third-party outages)
- How to raise a ticket and how to escalate

## 11. Customer acceptance

| Item | Required |
|---|---|
| UAT sign-off | Signed, with the list of test cases passed |
| Known issues accepted | Listed with an agreed fix plan |
| Go-live acceptance | Signed after the hypercare period, or deemed per contract ⚖ |
| Handover checklist | Signed by both parties |

## 12. Records

Agreement, DPA, CRD, quotation, acceptance certificates and the handover checklist are stored in the project folder and the contract register (Finance), with renewal dates tracked.
