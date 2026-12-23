# Project Handover Checklist

> Template EZL-TPL-HND v0.1 · Policy: [08 — Customer Agreement & Handover](../08-Customer-Agreement-and-Handover.md)
> Never write a password, key, token or OTP into this document. Record only **that** a credential was transferred and **how**.

| Field | Value |
|---|---|
| Project ID | `PRJ-<YYYY>-<NNN>` |
| Client (legal name) | |
| Track | P — Zen OS / C — Custom |
| Handover date | |
| eZentix handover lead | |
| Client receiver | |

## A. Pre-handover conditions

| # | Item | Done | Evidence / reference |
|---|---|---|---|
| A1 | UAT signed | ☐ | |
| A2 | No open Critical/High defects; known issues listed in section H | ☐ | |
| A3 | Final / milestone payment received (as required by contract) | ☐ | |
| A4 | Production deployment matches the accepted release (tag / SHA recorded) | ☐ | |

## B. Deployment information

| # | Item | Value / location | Done |
|---|---|---|---|
| B1 | Customer ordering URL and QR base URL | | ☐ |
| B2 | Admin URL | | ☐ |
| B3 | Waiter URL | | ☐ |
| B4 | Kitchen URL | | ☐ |
| B5 | API base URL | | ☐ |
| B6 | Hosting providers and account owner per component | | ☐ |
| B7 | Database location / region and account owner | | ☐ |
| B8 | Deployed versions (tag / SHA per component) | | ☐ |
| B9 | Backup schedule, retention and restore-request process | | ☐ |
| B10 | Table QR codes generated, printed and checked (scan test on each) | | ☐ |

## C. On-site setup (Track P)

| # | Item | Value | Done |
|---|---|---|---|
| C1 | Print-service PC (name / location), installed version | | ☐ |
| C2 | Print service starts automatically with Windows | | ☐ |
| C3 | Printers: model, connection (LAN IP / USB share / USB direct), role (KOT / bill / both) | | ☐ |
| C4 | Test KOT and test bill printed on every printer | | ☐ |
| C5 | Printer device key registered (record key **name** only) | | ☐ |
| C6 | Only one print bridge connected per outlet (prevents double printing) | | ☐ |
| C7 | Staff devices (phones, tablets, kitchen display) logged in and tested | | ☐ |
| C8 | Backup internet recommendation given | | ☐ |

## D. Credentials and access transfer

| # | Account / credential | Owner after handover | Transfer method | Rotated after transfer? | Done |
|---|---|---|---|---|---|
| D1 | Restaurant admin login (owner's phone) | Client | Created with the client's own phone | n/a | ☐ |
| D2 | Manager / staff accounts | Client | Created in Admin → Employees | n/a | ☐ |
| D3 | eZentix support account (if contract allows) | eZentix | Listed here | | ☐ |
| D4 | Payment gateway merchant dashboard | Client | Client's own account; eZentix developer access removed | | ☐ |
| D5 | Domain / DNS | | | | ☐ |
| D6 | App-store accounts (if any) | | | | ☐ |
| D7 | Source repository (Track C, if contracted) | | Ownership transfer / archive | | ☐ |
| D8 | Server secrets (Track C full handover only) | | Password-manager share | ☐ Rotated | ☐ |
| D9 | Temporary accounts, test keys and contractor access removed | eZentix | | | ☐ |

## E. Source code (Track C, if contracted)

| # | Item | Done |
|---|---|---|
| E1 | Code delivered matches the deployed version | ☐ |
| E2 | Secret scan clean (no `.env`, keys, keystores, archives with credentials) | ☐ |
| E3 | No client personal data or other clients' material in code or history | ☐ |
| E4 | README: build, run, deploy; environment-variable **names** | ☐ |
| E5 | Dependency list with licences | ☐ |
| E6 | Architecture and API documentation | ☐ |

## F. Documentation and training

| # | Item | Done |
|---|---|---|
| F1 | Admin training (attendees recorded) | ☐ |
| F2 | Waiter training | ☐ |
| F3 | Kitchen training | ☐ |
| F4 | Rider training (if delivery) | ☐ |
| F5 | User guides delivered | ☐ |
| F6 | Outage fallback procedure handed to the outlet manager (paper KOT, cash, who to call) | ☐ |

## G. Support transition

| # | Item | Done |
|---|---|---|
| G1 | Support tier, hours, channels and response times communicated | ☐ |
| G2 | Warranty / AMC start and end dates recorded | ☐ |
| G3 | Client added to the support register and contract/renewal register | ☐ |
| G4 | Escalation contacts exchanged | ☐ |

## H. Known issues accepted by the client

| # | Issue | Agreed action | Target date |
|---|---|---|---|
| | | | |

## I. Sign-off

The client confirms receipt of the items above and acceptance of the delivered system, subject to the known issues in section H.

| | eZentix Labs LLP | Client |
|---|---|---|
| Name | | |
| Designation | | |
| Signature | | |
| Date | | |
