# POL-07 — Repository Management Policy

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-POL-07 |
| Document title | POL-07 — Repository Management Policy |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 |
| Owner | Technical Lead |
| Reviewer | Managing Partner |
| Approver | Managing Partner [MCR] |
| Creation date | 2026-12-16 |
| Last updated | 2026-12-16 |
| Review date | On approval, then annually [MCR] |
| Classification | Internal |
| Status | DRAFT — MANAGEMENT APPROVAL REQUIRED |

## 1. Purpose

Keep company code private, owned by the company, and safe to deploy.

## 2. Applies to

All source repositories of eZentix Labs LLP.

## 3. Policy statements

### Ownership and visibility

- Repositories are owned by a company-controlled GitHub organisation [MCR: MDR-10]. The Zen OS repository was public until management changed it; it was verified private on 2026-12-16.
- Repositories holding confidential code or documents stay private.

### Branches

- `main` = production (protected, PR only, CI required once CI exists); `dev` = integration; `feature/*`, `hotfix/*`.

### Content rules

- No secrets, client data, binaries or release bundles in git. A tracked archive still contains a printer key and another (deleted locally but not yet committed) contains customer data; both remain in history until MDR-11 is decided.

### Releases

- Tag every production deployment and keep a release log (no tags exist today).

### Licence

- The backend currently declares an open-source licence (`ISC`) and no LICENSE file exists; proprietary notice to be decided with counsel [LGR].

## 4. Items requiring decision before approval

- GitHub organisation and plan; branch protection settings. [MCR]

## 5. Exceptions

Any exception requires written approval by the policy approver and is recorded with its reason and expiry date.

## 6. Compliance

Breaches are handled proportionately under the Code of Conduct; deliberate leaks of code, credentials or client data are treated as gross misconduct [LGR: disciplinary procedure].

## 7. Related procedures

- [SOP-07 Development](../sops/SOP-07-Development.md)
- [SOP-08 Code Review](../sops/SOP-08-Code-Review.md)
- [SOP-10 Release Management](../sops/SOP-10-Release-Management.md)
