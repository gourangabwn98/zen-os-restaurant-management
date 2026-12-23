# Improvement Roadmap

| Field | Value |
|---|---|
| Document ID | EZL-BOD-RDM |
| Version | 0.1 (Draft) |
| Owner | CEO / Managing Partner (business items) · CTO (technical items) |
| Source | [EXISTING-VS-REQUIRED.md](EXISTING-VS-REQUIRED.md) — gap IDs in brackets |
| Start date | On approval of this pack **[MCR]** |

## 1. Purpose

This is a phased, dependency-ordered plan to close the gaps. It is deliberately **process and governance first**: nothing here asks for new product features, except where an existing defect creates legal or security exposure.

> This roadmap recommends actions. **No application code was changed** in preparing it. Each technical item still goes through the Developer SOP, QA and deployment policy once approved.

## 2. Phase overview

```mermaid
flowchart LR
    A["Phase 0: Days 0 to 14 - Stop the bleeding"] --> B["Phase 1: Days 15 to 30 - Foundations"]
    B --> C["Phase 2: Days 31 to 90 - Operate consistently"]
    C --> D["Phase 3: Months 4 to 12 - Scale"]
```

## 3. Phase 0 — Stop the bleeding (days 0–14)

Items with live security, legal or client exposure.

| # | Action | Gap | Owner | Done when |
|---|---|---|---|---|
| 0.1 | Revoke and reissue printer-device keys found in committed archives; update the client print PC | C-01 | CTO | Old keys rejected by the server |
| 0.2 | Assess the committed client customer data as a personal-data incident; document the assessment ⚖ | C-01, U-04 | CTO + Partner + counsel | Incident report filed |
| 0.3 | Remove the legacy socket emits carrying PII to anonymous connections | C-02 | CTO | Deployed; regression R9 passes |
| 0.4 | Remove the unauthenticated WhatsApp test route | C-03 | CTO | Deployed |
| 0.5 | Decide the contracting / IP-owning entity and brand names | G-01 (M-01) | Partners | Written decision |
| 0.6 | Inventory every business-critical account and its owner; set up a company password manager with Partner break-glass access | G-04, G-05 | CTO + Partner | Account register complete |
| 0.7 | Confirm the database backup configuration and take a verified backup | O-04 | CTO | Backup evidence recorded |
| 0.8 | Confirm Client A's contractual status | U-01 (M-11) | MP | Status documented |

## 4. Phase 1 — Foundations (days 15–30)

| # | Action | Gap | Owner | Done when |
|---|---|---|---|---|
| 1.1 | Review and approve this pack; resolve the MCR list (M-01 to M-17) | G-02 | Partners | Approval record signed (README §5.1) |
| 1.2 | Create the GitHub organisation; transfer the repository; enforce 2FA; protect `main` | G-04, Q-04 | CTO | Org live; protection on |
| 1.3 | Fix failing backend/customer tests, admin lint and i18n errors | Q-02 | CTO | Quality gate fully green |
| 1.4 | Add CI running the gate on every PR | Q-03 | CTO | CI required on `main` |
| 1.5 | Start tagging releases and keeping the release log; record the currently deployed SHAs | Q-05, O-01 | CTO | First tagged release |
| 1.6 | External uptime monitor on `/api/health`, plus error alerting | O-03 | CTO | Alerts reach the CTO |
| 1.7 | Approve price list, rate card, discount matrix and milestone structure | S-01, S-04 (M-05) | Partners + Finance | Approved price list v1 |
| 1.8 | Approve support tiers and hours; set up a central help-desk or shared inbox | U-02, U-03 (M-08, M-10) | MP + Support | Tickets logged centrally |
| 1.9 | Engage counsel: client agreement, SLA schedule, DPA, privacy policy, contractor NDA + IP assignment ⚖ | C-09, U-01, P-03 | Partners | Drafts received |
| 1.10 | Assign owners and dates to Client A's open decisions | D-03 (M-11) | PM / MP | Decision log updated |
| 1.11 | Complete the position register and RACI ownership | P-01 (M-03) | Partners | Doc 02 §2.2 filled in |

## 5. Phase 2 — Operate consistently (days 31–90)

| # | Action | Gap | Owner |
|---|---|---|---|
| 2.1 | Build staging (separate DB, Firebase, JWT secret, PhonePe UAT) with a synthetic seed; use it for a demo deployment too | O-02, S-06 | CTO |
| 2.2 | Use the CRD template, quotation template and project tracker on every new engagement; retro-baseline Client A | D-01, D-04, S-04 | BA / PM |
| 2.3 | Change-request log with written approvals | D-02 | PM |
| 2.4 | QA regression test cases R1–R12 and QA sign-off per release | Q-06, D-05 | QA / CTO |
| 2.5 | Release notes per release (template T7) and a planned-maintenance procedure | D-07, U-05 | PM / CTO |
| 2.6 | Handover checklist for Client A (retrospective) and all new projects | D-06 | PM |
| 2.7 | Security hardening: token revocation, socket Inactive check, helmet, rate limiting, CORS allow-list | C-04, C-05 | CTO |
| 2.8 | Patch Critical/High dependency advisories; monthly audit | C-06 | CTO |
| 2.9 | Proprietary licence notices | C-07 | CTO ⚖ |
| 2.10 | Skipped-print-job alert | O-05 | CTO |
| 2.11 | CRM / lead register with pipeline stages; client and renewal register | S-03, U-06 | Sales / Finance |
| 2.12 | Review website claims against shipped features | S-05 | CTO + Marketing |
| 2.13 | Access register; onboarding/offboarding SOP in use | P-02 | Admin + CTO |
| 2.14 | Confirm accounting tool; quote → invoice → collection flow; cost tagging per client | F-01, F-02 | Finance |
| 2.15 | First monthly KPI dashboard (with the KPIs that have data) and monthly management review | F-03 | MP |
| 2.16 | Decide offline scope and tier enforcement | O-06, S-02 (M-06, M-12) | Partners + CTO |
| 2.17 | Data-export procedure for client exit (manual first) | C-10 | CTO |

## 6. Phase 3 — Scale (months 4–12)

| # | Action | Gap | Trigger |
|---|---|---|---|
| 3.1 | Hire a support/implementation executive, then a second developer | G-05, P-01 | Per Doc 02 §2.3 triggers |
| 3.2 | Engage contractors (Android printing → payments → offline), only after Phase 1 legal and repository isolation are complete | P-03 (M-16) | Partners approve |
| 3.3 | Route the in-app support form to the central ticket system | U-02 | Help-desk chosen |
| 3.4 | Server-side tier entitlements (if tiers are sold) | S-02 | M-06 decision |
| 3.5 | Frontend tests for critical UI flows | Q-07 | CI stable |
| 3.6 | Performance-evaluation cycle | P-04 | Team ≥2 employees |
| 3.7 | Annual security audit; quarterly restore test; annual review of this pack | C-08, O-04, G-02 | Calendar |
| 3.8 | Compare the pack against the reference PDF, if supplied | G-03 | PDF available |

## 7. Dependencies

| Item | Depends on |
|---|---|
| CI (1.4) | Green quality gate (1.3) and the GitHub org (1.2) |
| Contractor engagement (3.2) | Legal pack (1.9), org + repository isolation (1.2), staging (2.1), Phase 0 security fixes |
| SLA commitments in contracts | Uptime monitoring (1.6), support tiers (1.8) |
| KPI dashboard (2.15) | CRM (2.11), tracker (2.2), help-desk (1.8), accounting (2.14) |
| Client agreements (1.9) | Entity decision (0.5) |

## 8. Success measures at day 90

- [ ] Zero open Critical security findings; printer keys rotated
- [ ] All business-critical accounts company-owned, with break-glass access
- [ ] Quality gate green and enforced by CI on `main`; every production release tagged
- [ ] Uptime monitoring live; backup restore tested at least once
- [ ] Approved price list, support tiers and a counsel-reviewed client agreement template
- [ ] Every active client has a signed agreement (or a documented plan to get one)
- [ ] Every new engagement has a CRD, quote, tracker and handover checklist
- [ ] First two monthly management reviews held with a KPI dashboard
