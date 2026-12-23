# ZEN-10 — Release and Change Management

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-10 |
| Document title | ZEN-10 — Release and Change Management |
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

## Current state

| Control | Status |
|---|---|
| Branching (feature → dev → main) | Partially implemented (inferred from branches) |
| Pull-request review records | Not verified |
| CI pipeline | Not implemented |
| Release tags and release log | Not implemented |
| Staging environment | Not implemented |
| Automated tests | Implemented (backend test files, print-service suite); current pass status Not verified |

## Required process

- Changes requested by clients: [SOP-15 Change Request](../sops/SOP-15-Change-Request.md)
- Build: [SOP-07](../sops/SOP-07-Development.md), [SOP-08](../sops/SOP-08-Code-Review.md)
- Test: [SOP-09](../sops/SOP-09-QA-and-Testing.md)
- Release: [SOP-10](../sops/SOP-10-Release-Management.md) with tag and release notes
- Deploy: [SOP-11](../sops/SOP-11-Production-Deployment.md) outside service hours; backup first
- Print-service and rider-app builds come from tagged source, without secrets
