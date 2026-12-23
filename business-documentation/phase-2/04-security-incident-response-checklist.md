# 04 — Security Incident Response Checklist

| Field | Value |
|---|---|
| Document ID | EZL-P2-04 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft) |
| Owner | Incident Lead (default: Technical Lead **[MCR]**) |
| Reviewer | Managing Partner |
| Approver | Managing Partner **[MCR]** |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | After every SEV-1/SEV-2 incident, and annually |
| Classification | Confidential |
| Status | Draft — proposed as the interim procedure (gap VG-41) |

> **Use:** copy this checklist into a new incident record for each event (`INC-<YYYY>-<NNN>`). A **risk** or **exposure** is not automatically a **breach**: section 5 decides that, with legal input. Never paste secrets or personal data into the incident record; refer to them by location and type only.

## 1. Roles

| Role | Default holder | Responsibilities |
|---|---|---|
| Incident Lead | Technical Lead **[MCR]** | Runs the checklist, coordinates technical work, keeps the timeline |
| Decision Authority | Managing Partner | Approves containment that affects clients, external communications and closure |
| Legal / Privacy Adviser | External counsel **[LGR]** | Notification duties, wording, regulator contact |
| Communications Owner | Managing Partner (or delegate) | Sends only approved messages |
| Scribe | Any team member | Records the timeline and decisions |

If only one person is available, they act as Incident Lead and must inform the Managing Partner before any external communication.

## 2. Severity

| Level | Definition | Examples |
|---|---|---|
| SEV-1 | Confirmed or likely compromise of personal data, credentials or payments; or all clients unable to operate | Leaked active credential used by an unknown party; payments wrongly marked paid |
| SEV-2 | Exposure of sensitive data or credentials with unknown use; or a major function down for a client | Credential found in a public location; order data reachable without authentication |
| SEV-3 | Weakness with limited exposure; no evidence of use | Unprotected test route with no unusual usage |
| SEV-4 | Policy deviation without exposure | Secret committed to a private branch and caught in review |

Severity can be raised or lowered as facts emerge; record each change with its reason.

## 3. Detection and logging (first hour)

- [ ] Open incident record `INC-<YYYY>-<NNN>`; note who reported, when, and how
- [ ] Assign Incident Lead and Scribe
- [ ] Set initial severity
- [ ] Inform the Managing Partner (SEV-1/SEV-2: immediately)
- [ ] Describe **what** is exposed or affected **by type and location only** (e.g. "printer key in archive X", "customer phone fields in file Y")
- [ ] Freeze non-essential changes to affected systems until evidence is preserved

## 4. Evidence preservation (before changing anything)

- [ ] Record commit IDs, file paths, dates first committed, branches and remotes containing the material
- [ ] Record repository visibility and, where available, traffic, clone, fork and secret-scanning data (screenshots with timestamps)
- [ ] Export relevant server, hosting and provider logs (access logs, socket connection logs, messaging usage) for the exposure window **[NVE until accessed by an authorised owner]**
- [ ] Record the current configuration of affected accounts (who has access)
- [ ] Store evidence in a restricted location; note who collected it and when
- [ ] **Do not** rewrite git history, delete archives or rotate credentials until the items above are captured, unless the Decision Authority approves immediate action to stop active misuse

## 5. Impact assessment

- [ ] Which systems, clients and outlets are affected?
- [ ] Which credentials are involved? Are they still valid? Since when were they exposed?
- [ ] Is there evidence of **use** (unknown printer connections, unexpected messages, unusual API traffic)?
- [ ] Which personal data is involved (categories, approximate number of individuals; **never copy the data itself**)?
- [ ] Who is the Data Fiduciary for that data (normally the client restaurant) and what do the contract terms say **[LGR]**?
- [ ] Financial impact (messaging costs, payment discrepancies)?
- [ ] Operational impact on client service?
- [ ] Conclusion: **exposure only** / **suspected breach** / **confirmed breach**, with reasoning, reviewed by counsel for any personal-data case **[LGR]**

## 6. Containment

- [ ] Remove or restrict public access to the exposed material (e.g. repository visibility), as approved
- [ ] Disable vulnerable routes or features (e.g. unauthenticated endpoints, legacy events) via the normal emergency release path
- [ ] Block suspicious clients, devices or tokens where identifiable
- [ ] Inform the affected client before any action that changes their outlet's operation (e.g. printer key change), scheduled outside service hours where possible

## 7. Credential rotation

- [ ] List every credential possibly exposed (by name, never value): printer-device keys, signing secrets, provider API keys, database credentials, gateway keys
- [ ] For each: owner, where it is used, rotation steps, client impact (e.g. rotating the server signing secret signs out every user)
- [ ] Rotate in a planned window; verify old credentials are rejected
- [ ] Update the key/credential register (names, dates, holders; never values)
- [ ] Confirm no new credential is written into any repository, archive or chat

## 8. Access review

- [ ] Review repository collaborators, deploy keys and organisation members
- [ ] Review hosting, database, Firebase, messaging, payment and domain account users
- [ ] Review staff accounts in affected client deployments (especially Inactive users with live sessions)
- [ ] Remove unneeded access; record changes in the access register

## 9. Legal and privacy review **[LGR]**

- [ ] Counsel reviews the impact assessment
- [ ] Determine notification duties and timelines (client as Data Fiduciary, regulator, individuals) under applicable law, including the DPDP Act 2023 and the CERT-In directions, if applicable **[LGR]**
- [ ] Determine contractual notification duties to clients
- [ ] Record counsel's advice and the decision taken

## 10. Communication approval

- [ ] Draft each message (client, individuals, regulator, provider) using facts from the incident record only, with no speculation
- [ ] Counsel reviews any external message involving personal data **[LGR]**
- [ ] The Managing Partner approves each message **before** it is sent
- [ ] Record recipient, channel, time and approver for every message
- [ ] Internal staff briefed on what may and may not be said

## 11. Recovery

- [ ] Fixes released through QA (or the emergency path with retrospective review)
- [ ] Monitoring added for recurrence (e.g. unknown printer connections, route hits)
- [ ] Client service confirmed normal

## 12. Closure verification

- [ ] Every containment and rotation item verified with evidence (not just "done")
- [ ] Legal and communication decisions recorded
- [ ] Root cause identified
- [ ] Prevention actions created as gaps or roadmap items with owners and dates
- [ ] Post-incident review held within **[MCR]** business days
- [ ] Decision Authority signs closure

## 13. Incident record summary (fill in)

| Field | Value |
|---|---|
| Incident ID | |
| Opened / closed | |
| Severity (initial → final) | |
| Classification (exposure / suspected breach / confirmed breach) | |
| Systems and clients affected | |
| Data categories affected (no data values) | |
| Credentials rotated (names only) | |
| Notifications made (to whom, when, approved by) | |
| Root cause | |
| Prevention actions (IDs) | |
| Closure approved by / date | |

## 14. Applying this checklist to the current findings

| Finding | Suggested starting severity | Notes |
|---|---|---|
| SR-06 public repository with SR-01 material | SEV-2 (exposure, use unknown) | Raise to SEV-1 if evidence of key use or data misuse is found |
| SR-02 order data to anonymous sockets | SEV-2 | Assess exploitation from logs if available **[NVE]** |
| SR-03 unauthenticated test route | SEV-3 | Raise if provider logs show unexpected sends |
