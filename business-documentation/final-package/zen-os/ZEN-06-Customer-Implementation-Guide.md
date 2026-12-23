# ZEN-06 — Customer Implementation Guide

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-06 |
| Document title | ZEN-06 — Customer Implementation Guide |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Project Manager |
| Reviewer | Technical Lead |
| Approver | Product Owner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

> **Status labels.** **Implemented** = present in the repository (branch `from-android-print`, checked 2026-12-16). **Partially implemented** = present with known limits. **Planned** = documented design only, no code. **Not verified** = cannot be confirmed from the repository. **Production deployment of any feature is Not verified**: the deployed commit is unknown (no release tags exist).

Procedure owner: [SOP-02 Customer Onboarding](../sops/SOP-02-Customer-Onboarding.md).

## Prerequisites at the outlet

- Stable internet (cloud mode cannot take orders offline)
- A Windows PC that stays on, for the print service
- Supported thermal printers (LAN or USB); certified list [MCR: MDR-20]
- Phones/tablets for staff; a screen for the kitchen
- For online payments: the restaurant's own payment-gateway merchant account and KYC

## Implementation steps

- Signed agreement and advance (SOP-05)
- Client data collected (TPL-07)
- Deployment provisioned; restaurant profile configured (ZEN-07)
- Menu, tables and QR codes
- Staff accounts
- Print service installed; new printer-device key registered; test prints
- Payment gateway sandbox test, then production (if used)
- Training (ZEN-08)
- UAT sign-off, go-live, hypercare [MCR duration], handover (TPL-16)

## Do not

- Reuse a printer-device key across PCs or outlets
- Ship a print-service package containing configuration files with keys or queue data
- Promise offline operation, multi-outlet reporting or other unimplemented features
