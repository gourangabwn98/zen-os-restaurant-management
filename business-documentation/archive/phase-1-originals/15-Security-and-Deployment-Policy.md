# 15 — Security & Deployment Policy

| Field | Value |
|---|---|
| Document ID | EZL-BOD-15 |
| Version | 0.1 (Draft) |
| Owner | CTO |
| Approver | Designated Partners |
| Covers | GitHub & code security policy · production deployment policy · information security policy |
| Related evidence | `SECURITY_AUDIT.md` · `docs/system-design/16-security-architecture.md` · `docs/system-design/22-technical-debt-and-risks.md` · `docs/developer-collaboration-audit/*` |

> This policy lists risks by reference only. It contains no secret values, keys, hostnames of production systems or personal data.

## 1. Purpose and principles

This policy protects eZentix Labs' source code, client data, credentials and production systems. Its principles:

1. **Least privilege:** access only to what the role needs, for as long as it is needed.
2. **Company ownership:** every business-critical account is owned by the LLP, not an individual.
3. **No secrets in code:** secrets live in environment configuration and a password manager.
4. **Verified before production:** nothing reaches production without passing the quality gate and an approval.
5. **Defence of client data:** client data is processed only for that client's service (Document 08 §7).

---

## 2. GitHub & code security policy

### 2.1 Repository ownership and structure

| Rule | Current state | Required |
|---|---|---|
| Repositories owned by a company GitHub organisation | Personal account | Create an organisation owned by the LLP; transfer the repository (rename to `zen-os-core` per `REPOSITORY_ISOLATION_STRATEGY.md`) |
| 2FA enforced for all members | Unknown | Enforced at organisation level |
| Base permission | n/a | **None**; access granted per repository |
| Private forking | n/a | Disabled |
| Contractors | Planned | Own repository per contractor; **never** access to core |
| Licence | Backend `package.json` says `ISC` (an open-source licence); no LICENSE files | Mark proprietary: `UNLICENSED` + proprietary notice ⚖ |

### 2.2 Branch protection (on `main`, and on `dev` where noted)

- Pull request required; at least 1 approval (CTO for critical areas).
- CI checks required to pass (§4.3). Today **no CI exists**.
- No force-push, no deletion.
- Linear history or squash merges **[CTO choice]**.
- Note: branch protection on private repositories needs a paid GitHub plan for organisations.

### 2.3 Secrets in code

| Rule | Detail |
|---|---|
| Never commit | `.env` files, API keys, salt keys, JWT secrets, printer-device keys, keystores, service-account JSON, database URIs |
| Never commit release bundles | `.zip`/`.exe` packages that include `.env` or `data/`. **This has happened:** two committed archives contain a live printer key and client customer data (risk R-01/R02) |
| Pre-commit protection | Enable GitHub secret scanning and push protection; consider a local pre-commit secret scanner |
| If a secret is committed | Treat it as compromised: **rotate first**, then remove it, then decide with the CTO whether to rewrite history. Rewriting history alone is never sufficient |
| `.env.example` | Variable names and placeholders only |

### 2.4 Dependencies and supply chain

- Lockfiles are committed. New dependencies are justified in the PR.
- Run `npm audit` monthly and on every dependency change. Current status shows critical/high advisories in several apps (`discovery/fact_sheet.md` §9). Fix Critical within **[MCR]** days and High within **[MCR]** days.
- Check licences (avoid copyleft in distributed proprietary code without approval).
- Prefer well-maintained packages; avoid native add-ons that need build toolchains (`CLAUDE.md` records the problematic `printer` package).

### 2.5 Code confidentiality

- Core business logic (order engine, pricing, inventory, payment application, schema, admin app, internal docs and audits) is **confidential** and never shared outside the core team (`IP_PROTECTION_REPORT.md`).
- Contractors receive contracts, staging access and reviewed extracts only.
- Code is never pasted into unapproved AI tools, forums or public gists.

---

## 3. Information security policy

### 3.1 Asset and data classification

| Class | Examples | Handling |
|---|---|---|
| **Restricted** | Production secrets, gateway keys, client personal data (diner phones, staff ID/bank details), security audits | Password manager / production only; need-to-know; never in chat or email |
| **Confidential** | Source code, architecture docs, pricing, contracts, client requirements | Company systems only; NDA |
| **Internal** | Policies, templates, internal reports | Staff only |
| **Public** | Website, published marketing | Approved before release |

### 3.2 Identity and access

| Control | Rule |
|---|---|
| Accounts | Named, individual; no shared logins |
| 2FA | Mandatory on GitHub, email, hosting (Render/Vercel), database (Atlas), Firebase/GCP, PhonePe, Twilio/MSG91, Cloudinary, domain registrar, password manager |
| Password manager | Company-owned **[MCR tool]**; a Partner holds break-glass access |
| Access register | Every grant and revocation recorded (Document 10) |
| Access review | Quarterly by the CTO; leavers removed same day |
| Production data access | CTO only by default; others with written approval, a ticket reference, and time-boxed |

### 3.3 Devices

Full-disk encryption, auto screen lock (≤5 minutes), OS and browser auto-update, no admin rights for daily use where practical, company data not on personal devices without approval. Clean up old project copies holding `.env` files on workstations (risk R22).

### 3.4 Product security baseline (Zen OS)

These items are known and open in the audits. They are product obligations that support the client-facing data-protection commitments in Document 08.

| Ref | Issue | Required action | Priority |
|---|---|---|---|
| R-01 | Printer key and client data in committed archives | Revoke and reissue printer keys; remove archives; decide on history purge; assess as a personal-data incident | **Critical** |
| R-02 / C2 | Legacy socket events send full orders with guest PII to the anonymous room | Remove legacy emits | **High** |
| R-03 / H6 | Unauthenticated test WhatsApp route | Remove route | **High** |
| R-04 | Deactivated staff can still open sockets in cloud mode | Apply the Inactive check in both modes | High |
| R-05 | Long-lived JWTs, no revocation | Shorter tokens + revocation | High |
| R-08 | No helmet, no global rate limit, CORS wildcard | Add | Medium |
| R-07 | OTP generation and storage weaknesses | Harden | Medium |

Status is tracked in the risk register and reported monthly (Document 07 §4.5).

### 3.5 Third-party and vendor security

Maintain a list of sub-processors (hosting, database, Firebase, SMS/WhatsApp, Cloudinary, payment provider, Google APIs): purpose, data shared, region, account owner, and the person responsible for renewal. Review annually.

### 3.6 Logging, backup and recovery

| Control | Requirement | Current |
|---|---|---|
| Application logs | Centralised, retained **[MCR]** days, no secrets or OTPs logged | Console only |
| Error alerting | Alerts to the CTO for server errors and crashes | None |
| Uptime monitoring | External monitor on `/api/health`; basis for any SLA | None |
| Database backups | Automated daily (minimum), retention **[MCR]**, encrypted | Not Verifiable |
| Restore test | At least quarterly, documented | None |
| Offline Edition (on-premises) | Backup/recovery kit (planned phase O9) | Manual only |

### 3.7 Security incidents

Handled as P1 per Document 07 §7: contain, rotate credentials, assess personal-data impact, notify per contract and law ⚖, then write an incident report with prevention actions.

### 3.8 Security reviews

- Security review of every change to auth, RBAC, sockets, payments or file upload (the security-reviewer agent plus the CTO).
- Full security audit at least annually and before onboarding contractors.

---

## 4. Production deployment policy

### 4.1 Scope

All production components: `restaurant-server` (cloud backend), `admin`, `customer`, `waiter`, `kitchen` (web apps), `delivery-app` (mobile builds), `print-service` releases installed at client sites, and Offline Edition installs.

### 4.2 Who may deploy

| Action | Authorised |
|---|---|
| Production deployment | CTO (or a named deputy approved by a Partner) |
| Emergency hotfix | CTO; retrospective review within 2 business days |
| Database scripts on production | CTO, after a backup and a dry run |
| Print-service install/update at a client | Implementation/support staff with a release package approved by the CTO |

### 4.3 Release quality gate (all must pass)

- [ ] Code merged to `main` via an approved PR
- [ ] CI green: backend tests, print-service tests (if changed), all frontend builds, admin lint and i18n check *(manual run until CI exists)*
- [ ] QA sign-off report: Release, or Release with known issues plus CTO acceptance (Document 12 §8)
- [ ] Client UAT sign-off, for client-requested changes
- [ ] Migration/script dry-run output reviewed
- [ ] Rollback plan written
- [ ] Release notes drafted (template T7)
- [ ] Deployment window agreed: **outside restaurant service hours**; planned maintenance notice ≥48 hours ahead if downtime is expected (template T8)

### 4.4 Deployment procedure

| Step | Action |
|---|---|
| 1 | Confirm a fresh database backup (or snapshot) exists |
| 2 | Tag the release on `main` (`vYYYY.MM.DD-n`); record the SHA in the release log |
| 3 | Deploy the backend; confirm `/api/health` |
| 4 | Run migration scripts (dry run, then apply), where needed |
| 5 | Deploy frontends; bump the PWA cache version where the service worker changed |
| 6 | Smoke test (§4.5) |
| 7 | Monitor for at least **[MCR]** minutes |
| 8 | Send release notes; update the release log |

### 4.5 Post-deployment smoke test

Login (admin, waiter, kitchen) → place a test order on a **designated test table** → confirm → kitchen receives → print test KOT → mark ready → settle the bill → confirm the dashboard. Payment: sandbox only, never a live transaction. Then cancel or clean up the test order per the client's agreed procedure **[MCR]**.

### 4.6 Rollback

- Frontends: redeploy the previous build.
- Backend: redeploy the previous tag. Schema/data changes must be backward compatible, or the script must have a written reverse procedure.
- Decision to roll back: CTO, within **[MCR]** minutes if smoke tests fail.

### 4.7 On-premises releases (print service, Offline Edition)

- Build release packages from a tagged commit, on a clean machine.
- The package **must not** contain `.env`, printer keys, `data/` queues or any client data. Verify with a file listing before distribution.
- Each client gets its own printer-device key, entered on site; never pre-filled in a shared package.
- Only one print bridge connected per outlet (prevents double printing, R-20).
- Do not commit release packages to git; store them in a private release location **[MCR]**.

### 4.8 Mobile builds

The company owns the release keystore, stored in the password manager/vault, never in git. Builds are made by the company from tagged source.

### 4.9 Environment separation

Production, staging and local use **different** databases, Firebase projects, JWT secrets and payment credentials (sandbox/UAT outside production). A missing staging environment is a gap to close (gap analysis).

### 4.10 Release log

| Date | Component | Tag / SHA | Deployed by | Changes (ticket/CR IDs) | Result | Rollback? |
|---|---|---|---|---|---|---|
| | | | | | | |
