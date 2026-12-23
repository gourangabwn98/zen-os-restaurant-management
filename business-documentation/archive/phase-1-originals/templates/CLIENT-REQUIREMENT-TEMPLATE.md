# Customer Requirement Document (CRD)

> Template EZL-TPL-CRD v0.1 · Standard: [04 — Customer Requirement Document](../04-Customer-Requirement-Document.md)
> Replace every `<…>` placeholder. Delete guidance lines (starting with `>`) before sending to the client.

| Field | Value |
|---|---|
| CRD number | `CRD-<YYYY>-<NNN>` |
| Project name | `<…>` |
| Version | `<0.1 draft / 1.0 baseline>` |
| Prepared by | `<BA name>`, eZentix Labs LLP |
| Date | `<DD-MM-YYYY>` |
| Engagement track | ☐ P — Zen OS product ☐ C — Custom project |
| Form | ☐ Short (Track P standard) ☐ Full |

---

## 1. Customer details

| Field | Value |
|---|---|
| Legal entity name | |
| Trade / brand name | |
| Registered address | |
| Outlet / site address(es) | |
| GSTIN | |
| PAN | |
| Primary contact (name, designation) | |
| Contact phone / email | |
| Authorised signatory | |
| Billing contact | |
| Technical contact (if any) | |
| Customer verification done (Document 08 §2) | ☐ Yes — by `<name>` on `<date>` |

## 2. Business overview

| Field | Value |
|---|---|
| Industry / business type | |
| Number of outlets / locations | |
| Number of users (by role) | |
| Daily transaction volume (approx.) | |
| Operating hours | |
| Current systems and tools in use | |
| Key business goals for this project | |

## 3. Problem statement

> What is not working today, who is affected, what it costs the business, and what success looks like. Keep it to one short paragraph per problem.

| # | Problem | Who is affected | Current impact | Desired outcome |
|---|---|---|---|---|
| P1 | | | | |

## 4. Functional requirements

> One testable statement per row. ID format `AREA-NN`. Priority uses MoSCoW. Fit (completed by CTO): Shipped / Configurable / Custom / Not feasible.

| ID | Area | Requirement | Priority | Fit | Acceptance criteria (Given / When / Then) |
|---|---|---|---|---|---|
| ORD-01 | Orders | | Must | | Given … When … Then … |
| | | | | | |

## 5. Non-functional requirements

| ID | Category | Requirement (measurable) | Priority |
|---|---|---|---|
| NFR-01 | Availability | e.g. "Cloud API available 99.5% monthly, excluding exclusions in the SLA" | |
| NFR-02 | Performance | e.g. "Order placement confirmed within 3 s at 50 concurrent users" | |
| NFR-03 | Supported devices / browsers | | |
| NFR-04 | Languages | | |
| NFR-05 | Security & access control | | |
| NFR-06 | Data retention & backup | | |
| NFR-07 | Offline / connectivity expectations | | |
| NFR-08 | Accessibility | | |
| NFR-09 | Regulatory (GST invoicing, DPDP, other) | | |

## 6. Technical requirements and environment

| Item | Client provides | eZentix provides | Notes |
|---|---|---|---|
| Hosting / cloud | ☐ | ☐ | Region (India preferred for personal data) |
| Domain / subdomain | ☐ | ☐ | |
| Database | ☐ | ☐ | |
| On-site PC (Windows, always on) for printing | ☐ | ☐ | Track P |
| Printers (model, connection: LAN / USB) | ☐ | ☐ | Certified list **[MCR]** |
| Internet at site (primary + backup) | ☐ | ☐ | |
| Devices for staff (phones, tablets, kitchen display) | ☐ | ☐ | |
| Mobile app store accounts (if any) | ☐ | ☐ | |

## 7. User roles

| Role | Number of users | What they must be able to do | What they must NOT be able to do |
|---|---|---|---|
| | | | |

## 8. Integrations

| Integration | Purpose | Account owner (client / eZentix) | Credentials provided by | Sandbox available? | Costs borne by |
|---|---|---|---|---|---|
| Payment gateway (e.g. PhonePe PG) | | Client (own merchant account) | Client, privately, never in plain-text chat | | Client (MDR) |
| SMS / WhatsApp | | | | | |
| Other | | | | | |

## 9. Data and migration

| Item | Detail |
|---|---|
| Data to migrate (menu, customers, items, history) | |
| Source format | |
| Personal data involved | |
| Who cleans the data | |

## 10. Budget

| Field | Value |
|---|---|
| Client's indicative budget range | |
| Payment preference (milestones / monthly / annual) | |
| Budget approver at client | |

## 11. Timeline

| Milestone | Client target date | Constraint (hard / soft) |
|---|---|---|
| Go-live | | |
| | | |

## 12. Deliverables

| # | Deliverable | Format | Acceptance method |
|---|---|---|---|
| D1 | | | |

## 13. Exclusions and assumptions

**Out of scope (explicit):**

1.
2.

**Assumptions:**

1.

**Client dependencies (with owner and date):**

| Dependency | Client owner | Needed by |
|---|---|---|
| | | |

## 14. Acceptance criteria (project level)

- All *Must* requirements pass their acceptance criteria in UAT.
- No open Critical or High defect.
- Deliverables in Section 12 handed over per the [Handover Checklist](HANDOVER-CHECKLIST.md).
- UAT acceptance window: `<N>` business days after the UAT build is shared. If the client gives no written feedback in that window, `<deemed acceptance terms — ⚖ legal review>`.

## 15. Open questions

| # | Question | Owner | Due |
|---|---|---|---|
| | | | |

## 16. Approval

By signing, both parties agree this CRD is the baseline scope. Changes follow the change-request procedure.

| | eZentix Labs LLP | Client |
|---|---|---|
| Name | | |
| Designation | | |
| Signature | | |
| Date | | |

---

### Appendix A — Zen OS outlet configuration checklist (Track P)

| Item | Provided? | Notes |
|---|---|---|
| Restaurant legal name, address, GSTIN, FSSAI (as printed on bills) | ☐ | |
| Logo (PNG/SVG) and brand colours | ☐ | |
| GST rate(s), service charge, packing / delivery charges | ☐ | |
| Payment modes: cash / UPI ID / PhonePe PG / split | ☐ | |
| Menu: sections, items, prices, half/full, veg/non-veg, add-ons, photos | ☐ | |
| Menu timings (breakfast/lunch/dinner windows) | ☐ | |
| Tables: numbers, capacity, areas | ☐ | |
| Staff list: name, phone, role (manager / waiter / chef / delivery) | ☐ | |
| Printer list: model, IP or USB, role (KOT / bill / both) | ☐ | |
| Edit window before the kitchen (default 3 min), business day end time | ☐ | |
| Languages required (English / Bengali) | ☐ | |
| Inventory and recipes required at go-live? | ☐ | |
| Home delivery required? Range, COD / online | ☐ | |
