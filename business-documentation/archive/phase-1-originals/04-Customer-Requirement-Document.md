# 04 — Customer Requirement Document (CRD) Standard

| Field | Value |
|---|---|
| Document ID | EZL-BOD-04 |
| Version | 0.1 (Draft) |
| Owner | Business Analyst (covered by PM / CTO until staffed) |
| Approver | CTO (technical), CEO / MP (commercial) |
| Template | [templates/CLIENT-REQUIREMENT-TEMPLATE.md](templates/CLIENT-REQUIREMENT-TEMPLATE.md) |
| Related | [01 Process](01-Business-Process-Flow.md) stages 4–6 · [05 Pricing](05-Pricing-and-Quotation-Policy.md) · [06 Implementation](06-Project-Implementation-Document.md) |

## 1. Purpose

The Customer Requirement Document (CRD) is the single, client-approved statement of what eZentix Labs will deliver. It is the basis for the estimate, the quotation, the agreement, acceptance testing and change control. **No quotation is issued and no development starts without an approved CRD.**

## 2. Evidence of current practice

| Practice | Evidence | Status |
|---|---|---|
| Requirement IDs per area | Client A tracker IDs (`GLB-01`, `ORD-01`, `INV-02`, …) referenced in code comments, tests and the completion report (`docs/HOTEL_KHOAI_CHANGE_ROUND.md`) | Implemented. Keep this pattern |
| Status per requirement at closure | COMPLETE / PARTIAL table with files and tests | Implemented |
| Discovery questionnaire with owners and due dates | `discovery/01_PRD_Discovery.xlsx` | Implemented (internal product discovery) |
| Client-approved scope document with version and sign-off | Discovery notes: "no SRS … no acceptance criteria or sign-off" | **Not Implemented** |
| Non-functional targets (uptime, response time, devices) | Discovery: "TBD – not determinable" | **Not Implemented** |

## 3. When a CRD is required

| Engagement | CRD required? | Depth |
|---|---|---|
| New Zen OS outlet, standard configuration | Yes, the **short form** (template Sections 1–3, 6, 8 and 12–14, plus Appendix A) | Configuration and data checklist |
| Zen OS with customisation | Yes, full form | Each change gets an ID |
| Custom project | Yes, full form | Full functional and non-functional requirements |
| Change request on a live project | Change request form (Document 06 §13) referencing CRD IDs | Delta only |

## 4. CRD lifecycle

| Step | Who | Output |
|---|---|---|
| 1. Discovery meeting(s) | BA + client decision-maker (+ CTO for complex work) | Meeting minutes |
| 2. Draft CRD v0.x | BA | Draft shared internally |
| 3. Internal fit/gap and feasibility | CTO | Each requirement tagged **Shipped / Configurable / Custom / Not feasible** |
| 4. Client review | Client | Comments |
| 5. Baseline v1.0 | BA → client signature | Signed CRD v1.0, stored in the project folder |
| 6. Changes | PM | Change requests referencing requirement IDs; CRD reissued as v1.1, v1.2, … |

## 5. Writing standards

- **One requirement, one ID, one testable statement.** Use `AREA-NN`: for example `ORD-03`, "A waiter can add items to an order that is already in the kitchen; the kitchen receives a change slip listing only the differences."
- **Priority:** MoSCoW (Must / Should / Could / Won't this phase).
- **Acceptance criteria** in Given / When / Then form for every *Must*.
- **No ambiguous words** ("fast", "user-friendly", "etc.") without a measurable definition.
- **State exclusions explicitly.** Items not written in the CRD are out of scope.
- **Record assumptions and dependencies.** Client-supplied items (menu data, logo, PhonePe KYC, the outlet PC, internet) are dependencies with owners and dates.
- **Business rules belong to the server.** For Zen OS, any requirement touching price, order status, payment status, role or stock is implemented server-side (CLAUDE.md rule 2). The BA records the rule; the CTO confirms where it is enforced.

## 6. Zen OS fit/gap checklist (Track P)

The BA uses this checklist during discovery so the client hears the product's real capability and limits before quoting. Status reflects `docs/system-design/25-implementation-status-matrix.md` and must be re-confirmed by the CTO for each proposal, because branch and production state can differ (`docs/system-design/00` §14).

| Capability | Typical client question | Answer guidance |
|---|---|---|
| QR/table ordering | "Can guests order from the table?" | Yes. Customer login is required in cloud mode; guest ordering is not available in the cloud |
| Waiter, kitchen and admin apps | | Yes, browser/PWA based on any phone, tablet or PC |
| KOT and bill printing | "Will my printer work?" | LAN and USB thermal printers via the Windows print service. A Windows PC must stay on at the outlet. Android printing is design-only |
| Online payment | "Can customers pay online?" | PhonePe PG (the client's own merchant account, KYC by the client) or UPI deep link with manual verification. No refund API yet |
| Split / combined bills | | Yes (cash + online split; combined bills) |
| Inventory and recipes | | Yes. Inventory V3 sits behind a flag; confirm with the CTO |
| Staff, attendance, leave | | Yes (attendance/duty tracking, leave). Not payroll |
| Home delivery with riders | | Built on a branch. Confirm production availability with the CTO |
| Multi-outlet consolidated reporting | | **Not available.** Each outlet is a separate deployment |
| Offline operation | | **Not available in cloud mode.** The Offline Edition is partially built; do not commit to it without CTO approval |
| Aggregators (Zomato/Swiggy), accounting (Tally/Zoho), card terminals, cash drawer | | **Not available** (roadmap only) |
| GST e-invoicing (IRN) | | **Not available** |
| Languages | | English and Bengali (admin, waiter, kitchen) |

## 7. Quality checklist before baseline

- [ ] Every *Must* requirement has an ID, an owner and acceptance criteria
- [ ] Non-functional requirements have numbers (availability, response time, data retention, supported devices)
- [ ] User roles and permissions are listed
- [ ] Integrations list which party owns each account and credential
- [ ] Exclusions and assumptions are written down
- [ ] The CTO has tagged fit/gap and signed feasibility
- [ ] Budget range and timeline constraints are recorded
- [ ] Data-protection points are captured: personal data collected, retention, who is fiduciary and who is processor
- [ ] The client signatory is identified and authorised

## 8. Records

The signed CRD, every revision and the change-request log are stored in the project folder **[MCR: document repository, e.g. company Google Drive]**. They are kept for the life of the contract plus the period management sets in the records-retention policy **[MCR]** ⚖ Legal review required.
