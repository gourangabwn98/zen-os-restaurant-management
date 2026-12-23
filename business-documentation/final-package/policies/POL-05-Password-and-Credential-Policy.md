# POL-05 — Password and Credential Policy

> **DRAFT — MANAGEMENT APPROVAL REQUIRED**

| Field | Value |
|---|---|
| Document ID | EZL-POL-05 |
| Document title | POL-05 — Password and Credential Policy |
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

Prevent credential exposure and limit damage when it happens.

## 2. Applies to

All passwords, API keys, tokens, signing secrets, printer-device keys and keystores.

## 3. Policy statements

### Storage

- Secrets live only in environment configuration on the server and in the company password manager [MCR: tool]; never in code, documents, tickets or chat.
- `.env.example` files contain variable names and placeholders only.

### Strength and 2FA

- Unique strong passwords; 2FA on GitHub, email, hosting, database, authentication, messaging, payment, domain and password-manager accounts.

### Printer-device keys

- One key per print PC per outlet; recorded by name only in the key register; entered on site; never pre-filled in a release package.

### Release packages

- Never include `.env`, keys or `data/` folders; never commit packages to git (two such archives leaked printer keys — SR-01).

### Exposure

- Any exposed secret is treated as compromised: rotate first, then remove, then decide on history clean-up (MDR-11). Removal alone is never enough.

### Rotation impact

- Rotating the server's signing secret signs out every user, including diners and staff — do it in a planned window outside service hours.

## 4. Items requiring decision before approval

- Password manager selection; rotation schedule. [MCR]

## 5. Exceptions

Any exception requires written approval by the policy approver and is recorded with its reason and expiry date.

## 6. Compliance

Breaches are handled proportionately under the Code of Conduct; deliberate leaks of code, credentials or client data are treated as gross misconduct [LGR: disciplinary procedure].

## 7. Related procedures

- [SOP-20 Access Management](../sops/SOP-20-Access-Management.md)
- [SOP-21 Security Incident](../sops/SOP-21-Security-Incident.md)
