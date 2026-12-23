# 05 — Pricing & Quotation Policy

| Field | Value |
|---|---|
| Document ID | EZL-BOD-05 |
| Version | 0.1 (Draft) |
| Owner | CEO / Managing Partner, with Finance |
| Approver | Designated Partners |
| Template | [templates/QUOTATION-TEMPLATE.md](templates/QUOTATION-TEMPLATE.md) |
| Related | [01 Process](01-Business-Process-Flow.md) stage 7 · [04 CRD](04-Customer-Requirement-Document.md) · [08 Agreement](08-Customer-Agreement-and-Handover.md) |

> **No company prices appear in this document.** Every rate, percentage and limit marked **[MCR]** must be set by management. A draft commercial model with *placeholder* prices exists outside the repository (`D:\Adds_cafe\business-docs\POS-Service-Legal-Mapping.md`, v0.1, which itself says to validate prices against competitors before publishing). It is a useful input, not an approved price list.

## 1. Purpose

Every quotation eZentix Labs issues must be consistently estimated, cover all costs, protect margin, be approved at the right level, and be traceable to an approved CRD.

## 2. Pricing models

| Model | Used for | Basis |
|---|---|---|
| **Subscription (SaaS)** | Zen OS per outlet | Tier × outlets × term (monthly / annual) |
| **One-time service fees** | Zen OS onboarding, menu setup, installation, training, data migration | Fixed fee per service from the rate card |
| **Fixed price** | Custom projects with a baselined CRD | Effort estimate × blended rate + costs + contingency + margin |
| **Time & materials (T&M)** | Unclear scope, ongoing enhancements, change requests | Hourly/daily rate × actual effort, with a cap if agreed |
| **Annual maintenance contract (AMC)** | Custom-built software after warranty | Percentage of project value per year, or a fixed monthly retainer |
| **Pass-through** | SMS/WhatsApp, third-party licences, hardware | At cost, or cost plus a handling margin **[MCR]** |

**[MCR] decisions:** tiers and their features; whether to resell hardware; whether to offer T&M at all.

## 3. Project estimation

### 3.1 Method

1. Start from the baselined CRD (Document 04). No estimate without a CRD.
2. The CTO breaks work into tasks of no more than 2 days each, per requirement ID.
3. For each task, estimate optimistic (O), most likely (M) and pessimistic (P) hours. Use the expected effort **E = (O + 4M + P) ÷ 6**.
4. Add effort for non-development activities as a percentage of development effort:

| Activity | Default allowance | Notes |
|---|---|---|
| Requirements & design | **[MCR]** % | Higher for Track C |
| Code review | **[MCR]** % | |
| QA & regression | **[MCR]** % | Order, payment, KOT and inventory changes need more |
| Project management & client meetings | **[MCR]** % | |
| Deployment, on-site setup & training | Fixed per site | Includes travel time |
| Documentation & handover | **[MCR]** % | |

5. Add **contingency** by risk level: Low **[MCR]** %, Medium **[MCR]** %, High **[MCR]** %. High risk includes new third-party integrations (e.g. a gateway V2 migration), hardware on unverified models, offline/sync work, or unclear requirements.
6. The CTO signs the estimate. Sales never changes effort figures.

### 3.2 Product-specific estimation notes (Zen OS)

| Work type | Estimation caution |
|---|---|
| Anything touching order status, pricing, payment or stock | Needs extra test effort; these rules are encoded in the state machine and transactions (CLAUDE.md) |
| New printer models or transports | Allow hardware test time and on-site visits |
| Payment gateway work | Includes client KYC lead time (outside our control) and UAT sign-off by the provider |
| Offline / sync | Architecture approval required before quoting (`docs/offline-edition/`) |
| Multi-outlet requests | Today each outlet is a separate deployment; consolidated reporting is new development |

## 4. Resource costing

| Element | How to compute |
|---|---|
| Cost rate per role (₹/hour) | (Annual salary or contractor fee + statutory costs + benefits) ÷ productive hours per year. **[MCR]** rates per role, set by Finance |
| Overhead loading | Office, tools, software subscriptions, admin and sales time as a % on cost rate **[MCR]** |
| Blended rate | Weighted average of the roles on the project |
| Sell rate | Cost rate × (1 + overhead) ÷ (1 − target margin) |

## 5. Infrastructure, licensing and third-party costs

Every quote lists who pays each recurring cost. These are the cost categories the Zen OS architecture actually uses (from `docs/system-design/17-…`, `18-…` and the `.env.example` files):

| Cost item | Used for | Typical payer | Quote treatment |
|---|---|---|---|
| Backend hosting (Render, inferred) | API + Socket.IO | eZentix (inside subscription) or client (dedicated) | **[MCR]** |
| Frontend hosting (Vercel, inferred) | Admin, customer, waiter apps | eZentix | Inside subscription |
| Database (MongoDB Atlas, inferred) | Data | eZentix or client | Tier depends on volume and backup needs |
| Firebase (Auth, FCM) | Customer/admin login, push | eZentix | Usually within the free tier; monitor |
| SMS / WhatsApp (Twilio / MSG91) | OTP, notifications | Client (pass-through) | Disclose per-message costs; DLT registration is the client's responsibility |
| Cloudinary | Images | eZentix | Inside subscription up to a fair-use limit **[MCR]** |
| Google APIs (Routes) | Delivery distance | eZentix or client | Per-request cost; set a cap |
| PhonePe PG MDR | Online payments | **Client**, under their own merchant agreement | Never collected by eZentix |
| Domain and SSL | Custom client domain | Client | |
| App store developer accounts | Rider / mobile apps | Client (in client's name) or eZentix | Decide per project |
| Hardware (printers, mini-PC) | On-site | Client | Separate hardware invoice **[MCR: resell?]** |
| Third-party libraries | Code | — | Open-source licences checked in review (Document 15) |

**Rule:** where eZentix pays a usage-based cost on the client's behalf, the agreement states a fair-use limit and the overage rate.

## 6. Maintenance and support charges

| Item | Policy |
|---|---|
| Warranty (custom projects) | Defects against the CRD found within **[MCR]** days of go-live are fixed free |
| Subscription support | Included at the level defined for the tier (Document 14) |
| AMC (custom projects) | **[MCR]** % of project value per year, covering defect fixes, security updates and dependency upgrades. Excludes new features |
| On-site visits outside scope | Per visit plus travel **[MCR]** |
| Out-of-hours emergency support | Premium rate **[MCR]** or only within the Enterprise tier |

## 7. Profit and discount approval

### 7.1 Margin rule

- **Gross margin** = (Quoted price − Direct cost) ÷ Quoted price, where direct cost = resource cost + project-specific third-party costs.
- Target gross margin: **[MCR]** %. Floor below which a Partner must approve: **[MCR]** %.
- Every quote carries a costing sheet showing effort, cost, contingency, margin and discount. The sheet is internal and never shared with the client.

### 7.2 Discount matrix

| Discount on list / computed price | Approver | Conditions |
|---|---|---|
| Up to **[MCR]** % | Sales | Standard reasons only (annual prepayment, multi-outlet) |
| Up to **[MCR]** % | CEO / MP | Written justification |
| Above that, or margin below floor | Designated Partners jointly | Strategic deals only; recorded in minutes |
| Free work of any kind | Designated Partners | Must still have a CRD and a zero-value quote for the record |

Approved reasons: annual prepayment, multiple outlets, reference/case-study consent (in writing), strategic market entry. **Not** approved: "client asked", or matching a competitor without evidence.

## 8. Payment milestones

### 8.1 Custom projects (Track C): recommended structure **[MCR]**

| Milestone | Trigger | Share |
|---|---|---|
| M0 — Advance | Agreement signed | **[MCR]** % |
| M1 — Design / CRD sign-off | Signed design or CRD v1.0 | **[MCR]** % |
| M2 — UAT build delivered | UAT build shared | **[MCR]** % |
| M3 — Go-live / acceptance | Signed acceptance | **[MCR]** % |

Rules: work starts only after M0 is received. Source code and admin credentials are handed over only after the final payment (Document 08), unless the agreement says otherwise.

### 8.2 Zen OS product (Track P)

| Item | Billing |
|---|---|
| One-time setup / installation / training | 100% in advance **[MCR]** |
| Subscription | Monthly or annual in advance **[MCR]** |
| Hardware | 100% in advance, separate invoice |
| Renewal | Invoice issued **[MCR]** days before term end |

### 8.3 Late payment

Follow the dunning schedule agreed in the contract. The draft mapping proposes reminders on days 1/3/7, restricted mode at day 10, suspension at day 15, termination at day 45 and data deletion at day 75. Do **not** suspend a live restaurant's ordering abruptly. ⚖ Legal review required for suspension, interest and MSMED Act implications.

## 9. Quotation process

| Step | Owner | Control |
|---|---|---|
| 1. CRD baselined | BA | Signed CRD |
| 2. Estimate | CTO | Signed costing sheet |
| 3. Price build-up | Sales + Finance | Rate card, third-party costs, margin |
| 4. Discount approval | Per §7.2 | Approval recorded |
| 5. Quotation issued | Sales | Numbered `Q-<YYYY>-<NNN>`, from the template, PDF, validity **[MCR]** days |
| 6. Quote register updated | Sales | Status: Sent / Revised / Won / Lost (with reason) |
| 7. Acceptance | Client | Written acceptance or signed agreement; then Document 08 |

Quotes must show GST separately and state applicable taxes, validity, payment terms, exclusions and assumptions. ⚖ Confirm GST treatment (SAC codes, place of supply, export of services if any) with the Chartered Accountant.

## 10. Change-request pricing

| Change size | Pricing | Approval |
|---|---|---|
| Within the agreed CRD (defect or clarification) | Free | PM |
| Small (≤ **[MCR]** hours) | T&M at the change-request rate, or bundled into the next milestone | PM + client written approval |
| Medium / large | New mini-quote with impact on timeline and price | CEO / MP + client signature |
| Change after go-live | AMC/subscription if covered; otherwise as above | |

Every change request records its ID, the requirement IDs affected, effort, price, schedule impact and the client approval **before** work starts (Document 06 §13).

## 11. Price-list governance

- The price list and rate card are approved by the Designated Partners and versioned.
- They are reviewed at least every 6 months against costs, competitors and win/loss data.
- Public website pricing (if any) must match the approved list and include only Shipped features.
