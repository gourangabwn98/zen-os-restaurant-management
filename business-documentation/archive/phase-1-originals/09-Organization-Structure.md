# 09 — Organization Structure

| Field | Value |
|---|---|
| Document ID | EZL-BOD-09 |
| Version | 0.1 (Draft) |
| Owner | Managing Partner **[MCR]** |
| Approver | Designated Partners |
| Diagram source | [diagrams/ORGANIZATION-CHART.mmd](diagrams/ORGANIZATION-CHART.mmd) |
| Related | [02 Roles & Responsibilities](02-Roles-and-Responsibilities.md) |

## 1. Purpose

This document shows the recommended organisation of eZentix Labs, how it maps onto today's evidenced team, and how it should grow. It does not name individuals; management fills in the position register in Document 02 §2.2.

## 2. Current structure (as evidenced)

The repository shows one technical owner doing almost all engineering work, with three external developer roles planned but not evidenced as engaged. No sales, finance, support or HR staff are visible from the code. **[MCR]**

```mermaid
flowchart TD
    P["Designated Partners - MCR"] --> O["Technical owner: CTO, development, QA, DevOps, client technical contact"]
    O -.-> A["Planned contractor A: offline and sync"]
    O -.-> B["Planned contractor B: Android printing"]
    O -.-> C["Planned contractor C: payments"]
```

Dotted lines = planned, not confirmed.

## 3. Target structure

Source: [diagrams/ORGANIZATION-CHART.mmd](diagrams/ORGANIZATION-CHART.mmd)

```mermaid
flowchart TD
    DP["Designated Partners"] --> MP["CEO / Managing Partner"]
    MP --> CTO["CTO"]
    MP --> REV["Revenue: Business Development, Sales, Marketing"]
    MP --> FIN["Finance and Administration"]
    MP --> PM["Project Management"]
    CTO --> DEV["Engineering: Developers"]
    CTO --> QA["Quality Assurance"]
    CTO --> UX["UI/UX Design"]
    CTO --> OPS["DevOps and Security"]
    PM --> BA["Business Analysis"]
    PM --> SUP["Customer Support and Implementation"]
    FIN -.-> CA["External Chartered Accountant"]
    MP -.-> LEG["External Legal Counsel"]
    CTO -.-> CON["External contractors"]
```

Dotted lines = external parties.

## 4. Departments

| Department | Head (role) | Functions | Key interfaces |
|---|---|---|---|
| Management | Designated Partners / CEO-MP | Strategy, compliance, approvals | All |
| Technology | CTO | Architecture, development, QA, DevOps, security, contractor oversight | PM, Support |
| Delivery | Project Manager | Project planning, BA, UAT, handover | Clients, Technology |
| Revenue | CEO-MP (until a sales lead is hired) | BD, sales, marketing, partnerships | Delivery (handover of won deals), Finance |
| Customer Success | Support lead (under PM until scale) | Support, implementation, training, renewals | Technology, Finance |
| Finance & Admin | Finance lead / Partner | Billing, collections, payroll, compliance, assets | All |

## 5. Phased growth model **[MCR]**

| Phase | Team shape | Trigger |
|---|---|---|
| **Now** (founder-led) | Partners + technical owner; external CA; contractors per project | — |
| **Phase 1** | + Support/implementation executive; + second developer | Two or more live outlets, or a committed roadmap |
| **Phase 2** | + Sales/BD executive; + part-time QA | Approved pricing, go-to-market start |
| **Phase 3** | + Project manager; + marketing; UI/UX on contract | Three or more concurrent projects |

## 6. Spans of control and reporting lines

- Every team member has exactly one line manager.
- Contractors report to the CTO for technical work and to the PM for schedule, under a written contract (Document 10 §5).
- While roles are combined, the RACI in Document 02 §5 shows who carries each accountability.

## 7. Key-person risk

| Risk | Mitigation |
|---|---|
| Nearly all technical knowledge with one person | Documentation (this pack, `CLAUDE.md`, `docs/system-design/`); second developer; shared credentials vault with a Partner holding break-glass access |
| Client relationships held personally | Client register and CRM owned by the company |
| Company accounts on personal logins | Move to company-owned accounts (Document 15 §2) |
