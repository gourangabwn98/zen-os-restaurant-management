# TPL-14 — Deployment Checklist

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-TPL-014 |
| Document title | TPL-14 — Deployment Checklist |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Managing Partner |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |
| Used by | [SOP-11 Production Deployment](../sops/SOP-11-Production-Deployment.md) |

> **How to use:** copy this template, replace every `<…>` placeholder or empty cell, and store the completed copy in the relevant project, client or management folder. Leave [TBD] where information is not yet available; never invent values.

| Field | Value |
|---|---|
| Release tag |  |
| Deployer |  |
| Date/time |  |

- [ ] Verified backup exists (date recorded)
- [ ] Backend deployed; /api/health OK
- [ ] Data scripts: dry run reviewed, then applied
- [ ] Web apps deployed; PWA cache version bumped where needed
- [ ] Print-service package built from tagged clean checkout; contains no .env, keys or data/
- [ ] Verification per approved smoke-test method (no real orders without client consent)
- [ ] Monitoring period completed
- [ ] Release log updated
- [ ] Client notified (release notes)
- [ ] Rollback performed? (record if yes)
