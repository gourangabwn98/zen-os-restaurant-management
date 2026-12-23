# ZEN-09 — Support and Troubleshooting Guide

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-09 |
| Document title | ZEN-09 — Support and Troubleshooting Guide |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Customer Support |
| Reviewer | Technical Lead |
| Approver | Product Owner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

> **Status labels.** **Implemented** = present in the repository (branch `from-android-print`, checked 2026-12-16). **Partially implemented** = present with known limits. **Planned** = documented design only, no code. **Not verified** = cannot be confirmed from the repository. **Production deployment of any feature is Not verified**: the deployed commit is unknown (no release tags exist).

Procedure: [SOP-13 Customer Support](../sops/SOP-13-Customer-Support.md). Severity levels: [POL-09](../policies/POL-09-Customer-Support-Policy.md). Response targets are not approved [MCR].

| Symptom | First checks | Workaround |
|---|---|---|
| KOT/bill not printing | Print PC on and online? Print service running? Printer powered, paper loaded? Only one print service connected? Jobs older than 30 minutes are skipped | Kitchen screen still shows orders; paper KOT |
| Kitchen screen not updating | Refresh; internet; sound enabled | Waiter relays orders |
| Staff cannot log in | Correct phone? Account active? OTP delivery working? | Admin places orders from the admin app |
| QR shows an error | Customer app address configured; QR regenerated after address change | Waiter takes order |
| Online payment pending | Check the gateway dashboard before marking anything paid | Accept cash/UPI and verify manually |
| Paid online after cancellation | Server logs only; no automatic refund | Restaurant refunds in its own gateway dashboard |
| Duty shows off | Duty ends only on explicit action; refresh | — |
| Whole system down | Check backend health endpoint; escalate SEV-1 | Paper KOT and cash |

## Support rules

- Log every contact centrally (the in-app form stores tickets only inside the client's database)
- Verify the caller before any change
- Never ask for OTPs/PINs/passwords; never mark orders paid for a client
- Suspected security issue → SOP-21 the same day
