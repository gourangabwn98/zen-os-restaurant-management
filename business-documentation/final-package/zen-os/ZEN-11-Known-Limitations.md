# ZEN-11 — Known Limitations

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-11 |
| Document title | ZEN-11 — Known Limitations |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Product Owner |
| Reviewer | Technical Lead |
| Approver | Product Owner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Confidential |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

> **Status labels.** **Implemented** = present in the repository (branch `from-android-print`, checked 2026-12-16). **Partially implemented** = present with known limits. **Planned** = documented design only, no code. **Not verified** = cannot be confirmed from the repository. **Production deployment of any feature is Not verified**: the deployed commit is unknown (no release tags exist).

Disclose these to prospects and clients where relevant.

## Product limitations

| Limitation | Status |
|---|---|
| One outlet per deployment; no consolidated multi-outlet reporting | By design |
| Cloud mode needs internet to place orders | By design; Offline Edition partial, not offered commercially (MDR-09) |
| Printing needs a Windows PC with the print service; Android printing Planned only | Implemented with limit |
| No automatic refunds | Not implemented |
| No food-aggregator, accounting, card-terminal or cash-drawer integration; no GST e-invoicing | Not implemented |
| No feature tiers or entitlement enforcement | Not implemented |
| Guest (no-login) ordering not available in cloud mode | Implemented restriction |
| Delivery fee and packing charge settings not applied to prices | Known issue |
| Print jobs not printed within 30 minutes are skipped without alert | Known issue |
| Two print services connected at once double-print | Known issue |

## Known security issues (open on 2026-12-16)

| Issue | Status |
|---|---|
| Legacy real-time events send order data to a room that unauthenticated connections join | Open (RSK-02) |
| An unauthenticated test route can send WhatsApp messages | Open (RSK-03) |
| Deactivated staff can keep live socket access in cloud mode; long-lived tokens | Open (RSK-12) |
| No security headers or rate limiting; CORS allows any origin | Open |

Details are Restricted and kept in the management folder; do not share outside management.
