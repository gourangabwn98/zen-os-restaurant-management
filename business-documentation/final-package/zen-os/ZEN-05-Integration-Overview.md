# ZEN-05 — Integration Overview

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-05 |
| Document title | ZEN-05 — Integration Overview |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Technical Lead |
| Reviewer | Technical Lead |
| Approver | Product Owner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

> **Status labels.** **Implemented** = present in the repository (branch `from-android-print`, checked 2026-12-16). **Partially implemented** = present with known limits. **Planned** = documented design only, no code. **Not verified** = cannot be confirmed from the repository. **Production deployment of any feature is Not verified**: the deployed commit is unknown (no release tags exist).

| Integration | Purpose | Account owner | Status | Notes |
|---|---|---|---|---|
| PhonePe Payment Gateway | Online payments | Restaurant's own merchant account | Implemented (V1 flow) | Paid only on checksum-verified success; refunds not implemented; newer API version Planned |
| UPI deep link | Fallback online payment | Restaurant UPI ID (admin-configured) | Implemented | Staff verify manually; opening the UPI app is not proof of payment |
| Firebase | Customer/admin login, push notifications | [MCR] | Implemented | |
| Twilio / MSG91 | Staff one-time passwords, WhatsApp | [MCR] | Implemented | Provider auto-detected from configured credentials; message registration (DLT) is the sender's responsibility [LGR] |
| Cloudinary | Images | [MCR] | Implemented | |
| Google APIs | Delivery distance | [MCR] | Implemented in repository | |
| OCR (Tesseract) | Menu and purchase-bill import | — | Implemented | |
| MongoDB | Database | [MCR] | Implemented | Hosting inferred (Atlas), Not verified |
| Thermal printers | KOT and bills | Restaurant | Implemented | Via print service on a Windows PC |

**Not integrated:** food aggregators, accounting software, card terminals, cash drawer, GST e-invoicing (Not implemented).

Secrets for these integrations live only in server environment configuration; none are recorded in this documentation.
