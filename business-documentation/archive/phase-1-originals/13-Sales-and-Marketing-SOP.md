# 13 — Sales & Marketing SOP (with Client Communication Templates)

| Field | Value |
|---|---|
| Document ID | EZL-BOD-13 |
| Version | 0.1 (Draft) |
| Owner | CEO / Managing Partner (until a sales lead is hired) |
| Approver | Designated Partners |
| Related | [01 Process](01-Business-Process-Flow.md) stages 1–8 · [04 CRD](04-Customer-Requirement-Document.md) · [05 Pricing](05-Pricing-and-Quotation-Policy.md) |

## 1. Purpose

This SOP defines how eZentix Labs generates, qualifies and converts demand, and how it communicates with prospects and clients consistently.

## 2. Current state (evidence)

| Item | Evidence | Status |
|---|---|---|
| Product and feature status for sales guardrails | Draft legal mapping (Shipped / Partial / Roadmap per feature, outside repo); `docs/system-design/25-…` | Partially Implemented |
| Website | ezentix.com (linked from the customer app) | Implemented (content not reviewed) |
| Pricing | Placeholder draft only | Not Implemented **[MCR]** |
| CRM, lead register, sales pipeline, marketing campaigns | None | Not Verifiable **[MCR]** |
| Case studies / references | None | Not Implemented |

## 3. Sales SOP

### 3.1 Ideal customer profile (Zen OS) **[MCR — confirm]**

| Attribute | Fit |
|---|---|
| Business | Single-outlet restaurants, cafés and hotel restaurants in India; dine-in with table service; optionally takeaway and own delivery |
| Needs | QR ordering, kitchen display, KOT/bill printing, staff control, inventory, UPI/PhonePe |
| Prerequisites | Stable internet; a Windows PC that stays on for printing; staff with smartphones |
| Poor fit today | Chains wanting consolidated multi-outlet reporting; outlets with unreliable internet needing full offline mode; aggregator (Zomato/Swiggy) or accounting integration as a must-have |

### 3.2 Qualification checklist

| Question | Record |
|---|---|
| Need: what problem, and how solved today? | |
| Outlets: how many, where? | |
| Decision-maker and budget holder identified? | |
| Budget range? | |
| Timeline / go-live target? | |
| Prerequisites: internet, PC, printers, devices? | |
| Must-have features, each checked against the CRD fit/gap list (Document 04 §6) | |
| Online payments wanted? Is a PhonePe merchant account in place or planned? | |

**Qualified** = need + decision-maker + budget within range + prerequisites achievable + all must-haves Shipped or quotable.

### 3.3 Sales stages

| Stage | Exit criterion | CRM status |
|---|---|---|
| New lead | Contact details and source logged | New |
| Contacted | First conversation held | Contacted |
| Qualified | Checklist §3.2 passed | Qualified |
| Demo done | Demo on the demo deployment (synthetic data) | Demo |
| Requirements | CRD v1.0 baselined | Requirements |
| Proposal sent | Quotation issued | Proposal |
| Negotiation | Within discount authority | Negotiation |
| Won | Signed agreement + advance | Won → hand to PM |
| Lost | Reason recorded (price, feature gap, competitor, timing, no decision) | Lost |

### 3.4 Demo rules

- Use only a dedicated **demo deployment with synthetic data**, never a client's live system.
- Show the real product. No mock-ups presented as working features.
- Disclose limits during the demo (Document 03 §5).

### 3.5 Handover from Sales to Delivery

Within 2 business days of winning: signed agreement, quotation, CRD, client contacts, promises made, and a commercial summary go to the PM. A handover meeting is held for anything non-standard.

## 4. Marketing SOP

### 4.1 Channels **[MCR — confirm budget and priorities]**

| Channel | Activity | Measure |
|---|---|---|
| Website (ezentix.com) | Product pages, contact form with source tracking | Visits, enquiries |
| Search (local SEO) | Google Business Profile; local restaurant-software keywords | Enquiries from search |
| Social (Instagram, LinkedIn, YouTube) | Short product demos, feature explainers, client stories (with consent) | Engagement, leads |
| Referrals | Client referral incentive **[MCR]** | Referred leads |
| Partnerships | Printer/hardware vendors, payment-provider relationship managers, restaurant associations | Partner leads |
| Direct outreach | Visits / WhatsApp to target outlets (opt-in, DLT-compliant) | Meetings booked |

### 4.2 Content approval

| Content | Approver |
|---|---|
| Feature claims | CTO (only Shipped features) |
| Prices | CEO / MP (approved list only) |
| Client names, logos, testimonials, screenshots | Client written consent + CEO / MP |
| Security / compliance claims | CTO; legal review for PCI/DPDP wording ⚖ |

### 4.3 Brand consistency

One company name and one product name in all public material (gap G-01: "eZentix Labs", "CharubalaInc LLP", "Zen OS" and "Sohoj" currently appear in different places). **[MCR]**

### 4.4 Lead capture

Every lead records name, business, phone/email, source, consent to be contacted, and date. Leads go into the CRM within 1 business day and are assigned to Sales.

## 5. Client communication templates

Replace `<…>` placeholders. Send from official channels only.

### T1 — First response to an enquiry

> Subject: Thank you for your interest in Zen OS — eZentix Labs
>
> Dear `<Name>`,
>
> Thank you for contacting eZentix Labs about `<restaurant management / your requirement>`. To recommend the right setup, could you share:
> 1. Number of outlets and their locations
> 2. What you use today for orders, billing and kitchen tickets
> 3. Your target go-live date
>
> We'd be happy to arrange a 30-minute demo at a time that suits you. Please suggest two or three slots.
>
> Regards,
> `<Name>` · `<Designation>` · eZentix Labs LLP · `<official phone>` · https://www.ezentix.com

### T2 — Demo confirmation

> Subject: Demo confirmed — `<Date, Time>`
>
> Dear `<Name>`,
>
> Your Zen OS demo is confirmed for `<date, time>` via `<link / at your premises>`. We will cover QR ordering, waiter and kitchen apps, KOT and bill printing, and `<items of interest>`. It helps if your owner or manager, and someone who handles the kitchen, can join.
>
> Regards, `<Name>`

### T3 — Proposal / quotation cover

> Subject: Proposal and quotation `<Q-YYYY-NNN>` — `<Client>`
>
> Dear `<Name>`,
>
> Please find attached our proposal and quotation `<Q-YYYY-NNN>`, based on the requirements we agreed (`<CRD-YYYY-NNN>` v`<x.y>`). It covers scope, timeline, charges, assumptions and exclusions. The quotation is valid until `<date>`.
>
> We'd be glad to walk you through it. Please let us know a convenient time.
>
> Regards, `<Name>`

### T4 — Welcome and kickoff (after signing)

> Subject: Welcome to eZentix Labs — next steps for `<Project>`
>
> Dear `<Name>`,
>
> Thank you for choosing eZentix Labs. Your project manager is `<PM name>` (`<contact>`). Next steps:
> 1. Kickoff meeting on `<date>` (agenda attached)
> 2. Please share the items in the attached checklist (menu, logo, GST details, staff list, printer details) by `<date>`
> 3. `<If online payments: please start your PhonePe Payment Gateway application; checklist attached>`
>
> We will send a short status update every `<day>`.
>
> Regards, `<Name>`

### T5 — Weekly status update

See [16 — §6 Project status reporting templates](16-Performance-and-KPI-Framework.md#6-project-status-reporting-templates).

### T6 — UAT invitation

> Subject: Ready for your testing — `<Project>` build `<version>`
>
> Dear `<Name>`,
>
> The build for `<milestone>` is ready for your review at `<staging link>`. Test logins are shared separately via `<secure method>`. Attached are the test cases mapped to the requirements we agreed. Please complete testing and send feedback or sign-off by `<date>` (`<N>` business days).
>
> Regards, `<Name>`

### T7 — Release / go-live notice

> Subject: `<Project>` — release `<version>` live on `<date>`
>
> Dear `<Name>`,
>
> Release `<version>` went live on `<date, time>`.
> **What's new:** `<bullets>`
> **How we verified it:** `<tests / UAT>`
> **Actions for you:** `<e.g. reprint table QR codes, refresh the kitchen screen>`
> **Known issues:** `<none / list>`
>
> For help, contact support at `<channel>`.
>
> Regards, `<Name>`

### T8 — Planned maintenance notice (at least 48 hours ahead)

> Subject: Planned maintenance — `<date>`, `<start–end>`
>
> Dear `<Name>`,
>
> We will carry out planned maintenance on `<date>` from `<start>` to `<end>` IST (outside your service hours). Expected impact: `<none / apps unavailable for up to N minutes>`. No action is needed. If this timing is a problem, please reply by `<date>`.
>
> Regards, eZentix Labs Support

### T9 — Incident notification and updates

> Subject: [Service issue] `<short description>` — update `<n>`
>
> Dear `<Name>`,
>
> We are aware of an issue affecting `<what>` since `<time>`. **Workaround:** `<e.g. take orders on paper KOT; payments by cash/UPI>`. Our team is working on it. Next update by `<time>`.
>
> Regards, eZentix Labs Support

### T10 — Change request acknowledgement

> Subject: Change request `<CR-NNN>` — `<title>`
>
> Dear `<Name>`,
>
> We've logged your request as `<CR-NNN>`. It is outside the agreed scope (`<CRD ref>`). Estimated impact: `<effort, price, schedule>`. Please confirm by reply if you'd like us to proceed. Work will begin after your written approval.
>
> Regards, `<PM name>`

### T11 — Payment reminder (polite, first)

> Subject: Payment reminder — invoice `<No.>` due `<date>`
>
> Dear `<Name>`,
>
> This is a friendly reminder that invoice `<No.>` for ₹`<amount>` was due on `<date>`. If you have already paid, please share the reference so we can update our records. Otherwise, we'd appreciate payment at your earliest convenience.
>
> Regards, Accounts, eZentix Labs LLP

### T12 — Project closure and handover

> Subject: `<Project>` — handover complete
>
> Dear `<Name>`,
>
> Thank you for working with us on `<Project>`. Attached is the signed handover checklist and the support details for your `<tier>` plan (hours, channels, response times). Your warranty/support period runs from `<date>` to `<date>`. We'd value your feedback in a short survey: `<link>`.
>
> Regards, `<Name>`

## 6. Client register

Maintain a register (CRM or spreadsheet **[MCR]**): client code, legal name, outlets, product/tier, contract start/end, renewal date, account owner, support tier, consent for marketing use, status.
