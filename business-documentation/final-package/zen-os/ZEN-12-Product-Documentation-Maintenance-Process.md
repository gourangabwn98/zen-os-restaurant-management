# ZEN-12 — Product Documentation Maintenance Process

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-ZEN-12 |
| Document title | ZEN-12 — Product Documentation Maintenance Process |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Product Owner |
| Reviewer | Technical Lead |
| Approver | Product Owner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

> **Status labels.** **Implemented** = present in the repository (branch `from-android-print`, checked 2026-12-16). **Partially implemented** = present with known limits. **Planned** = documented design only, no code. **Not verified** = cannot be confirmed from the repository. **Production deployment of any feature is Not verified**: the deployed commit is unknown (no release tags exist).

## Rules

- `CLAUDE.md` remains the authoritative engineering rulebook; these product documents summarise it for business use
- Update the relevant ZEN document in the same release that changes behaviour
- Change a status label only with evidence (code path, test, release tag)
- Production status changes only when a tagged release is recorded as deployed
- Never include secrets, customer data or Restricted security detail

## Review

- [ ] After every release: ZEN-04, ZEN-07, ZEN-09, ZEN-11 checked
- [ ] Quarterly: full ZEN set reviewed by Product Owner and Technical Lead
- [ ] Annually: MGT-09 checklist

Ownership and approval follow [SOP-24](../sops/SOP-24-Documentation-Management.md) and [POL-14](../policies/POL-14-Document-Control-Policy.md).
