# MGT-02 — Organization and Reporting Model

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-MGT-02 |
| Document title | Organization and Reporting Model |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner [MCR] |
| Reviewer | Technical Lead |
| Approver | Designated Partners [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On any organisational change, and annually |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

## 1. Current structure (evidence-based)

The repository shows one technical owner doing almost all engineering work (166 of 174 commits by one author identity; 8 by a second identity that may be the same person [NVE]). Three contractor roles were planned in internal audits but are not evidenced as engaged. No other staff are visible from the repository [MCR: team roster, MDR-03].

```mermaid
flowchart TD
    DP["Designated Partners - holders MCR"] --> TO["Technical owner: technical lead, development, QA, deployment, technical support"]
    TO -.-> C1["Planned contractor: offline and sync"]
    TO -.-> C2["Planned contractor: Android printing"]
    TO -.-> C3["Planned contractor: payments"]
```

Dotted lines are planned, not confirmed.

## 2. Target structure (proposed)

```mermaid
flowchart TD
    DP["Designated Partners"] --> MP["Managing Partner"]
    MP --> TL["Technical Lead"]
    MP --> PO["Product Owner"]
    MP --> PM["Project Manager"]
    MP --> SBD["Sales and Business Development"]
    MP --> FIN["Finance and Administration"]
    TL --> DEV["Developers"]
    TL --> QA["QA Engineer"]
    PM --> SUP["Customer Support and Implementation"]
    FIN -.-> CA["External Chartered Accountant"]
    MP -.-> LEG["External Legal Counsel"]
    TL -.-> CON["External contractors"]
```

Dotted lines are external parties.

## 3. Reporting lines and cadence

| From | To | Report | Cadence |
|---|---|---|---|
| Every team member | Line manager | Daily update (work done, plan, blockers) | Daily [MCR] |
| Project Manager | Client | Weekly status report | Weekly during delivery [MCR] |
| Project Manager | Managing Partner | Portfolio summary (RAG) | Weekly |
| Technical Lead | Managing Partner | Releases, defects, security status, incidents | Weekly / immediately for SEV-1–2 |
| Customer Support | Managing Partner | Support report | Monthly |
| Finance & Administration | Managing Partner | Revenue, collections, receivables, costs | Monthly |
| Managing Partner | Designated Partners | Management review pack and KPI dashboard | Monthly |

## 4. Hiring and assignment priorities (proposed)

| Priority | Role | Trigger [MCR] | Reason |
|---|---|---|---|
| 1 | Customer Support / implementation | More than one live outlet, or support consuming significant technical time | Frees the technical owner; on-site setup and training |
| 2 | Second developer | Committed roadmap beyond one person | Key-person risk (RSK-05) |
| 3 | Sales & Business Development | Pricing approved (MDR-04) | Pipeline |
| 4 | QA Engineer (part-time) | Two or more development streams | Independent verification |
| 5 | Project Manager | Several concurrent client projects | Delivery coordination |

## 5. Role descriptions

Summary role descriptions are in the [Handbook, Chapter 3](../../FINAL-BUSINESS-OPERATIONS-HANDBOOK.md#chapter-3--organizational-structure). Responsibilities by activity are in [MGT-01](MGT-01-Final-RACI-Matrix.md).
