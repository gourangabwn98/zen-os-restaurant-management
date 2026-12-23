# 03 — Security & Operational Risk Remediation Plan

| Field | Value |
|---|---|
| Document ID | EZL-P2-03 |
| Company / product | eZentix Labs LLP / Zen OS |
| Version | 0.1 (Draft) |
| Owner | Technical Lead (security owner **[MCR]**) |
| Reviewer | Managing Partner |
| Approver | Managing Partner **[MCR]** |
| Created / last updated | 2026-12-16 / 2026-12-16 |
| Review date | Weekly until all P0 items are closed |
| Classification | **Restricted**: describes unremediated weaknesses; do not share outside management and the technical owner |
| Status | Draft — **plan only; no remediation has been performed** |

## 1. Purpose and boundaries

This plan verifies, as far as is safely possible, the five risks raised in Phase 1 plus one new risk found in Phase 2, and sets out the technical and operational remediation for management approval.

**Boundaries observed during verification:** evidence was gathered with read-only repository commands. Archive contents were checked only for the *presence* of fields (booleans and counts); the two printer keys were compared by hash. No secret, URL value, name or phone number was displayed, copied or written here. No key was rotated, no file deleted, no history rewritten, no permission changed, no production system accessed and nobody notified.

**No breach is assumed.** The evidence shows **exposure**: sensitive material was reachable by people who should not have it. Whether anyone actually obtained or misused it is **[NVE]** and is the first question for the incident process ([04](04-security-incident-response-checklist.md)).

## 2. Summary

| Risk ID | Risk | Verification result | Priority | Suggested timeframe (planning target) |
|---|---|---|---|---|
| SR-06 | Public repository visibility (new) | **Verified** | P0 | Decision within 24 hours |
| SR-01 | Printer keys and customer data in git-tracked archives | **Verified** (key validity [NVE]) | P0 | Contain within 48 hours of approval |
| SR-02 | Order data sent to anonymous Socket.IO connections | **Verified** at code level (exploitation [NVE]) | P0 | Fix within 1 week |
| SR-03 | Unauthenticated WhatsApp test route | **Verified** at code level | P0 | Fix within 1 week |
| SR-04 | No visible signed client agreements | **[NVE]**: none in repository; may exist elsewhere | P1 | Status within 2 weeks; templates within 30 days |
| SR-05 | No centralised support-ticket visibility | **Verified** | P2 (interim control immediately) | Interim log within 1 week; tool within 60 days |

Timeframes are planning targets for management to confirm **[MCR]**, not commitments.

## 3. Risk details

### SR-06 — Public repository visibility

| Field | Detail |
|---|---|
| Description | The GitHub repository holding Zen OS (source, `CLAUDE.md`, `SECURITY_AUDIT.md`, `docs/`, `discovery/`, and the archives in SR-01) is publicly visible |
| Evidence location | `gh repo view --json visibility` on 2026-12-16 → `PUBLIC`; remote `origin` (personal account). Visibility history (since when public) **[NVE]** |
| Verification required | Since when the repository has been public; forks, stars, clones and traffic (GitHub Insights, owner access only); whether any secret-scanning alerts exist |
| Potential business impact | Anyone can obtain the credentials (SR-01), customer data (SR-01), a written list of known weaknesses, and the core product IP; competitive and reputational harm; client trust; possible data-protection obligations **[LGR]** |
| Recommended technical remediation | After a management decision (MDR-23): make the repository private; review collaborators and deploy keys; enable secret scanning; later, move it into a company organisation (MDR-10). Making it private does **not** undo copies already taken, so SR-01 containment still applies |
| Recommended operational remediation | Record the decision and the time of change; capture the evidence listed under *Verification required* **before** changing visibility (evidence preservation); add a "repository visibility" check to the monthly security review |
| Responsible role | Managing Partner (decision) · Technical Lead (execution) |
| Priority | P0 |
| Suggested completion timeframe | Decision within 24 hours |
| Validation criteria | Visibility reads private (or a documented decision with sensitive material removed); collaborator list reviewed and recorded |
| Incident response considerations | Treat as a potential exposure event under checklist 04: preserve traffic and fork evidence first; assess which data and credentials were exposed and for how long; legal review of notification duties **[LGR]** |

### SR-01 — Printer-device keys and customer data in git-tracked archives

| Field | Detail |
|---|---|
| Description | Two git-tracked archives each contain a `.env` with a printer-device key set (the two keys are **different**). One archive also contains a print queue holding customer name and phone fields |
| Evidence location | `Admin_provider.zip` (entries `Admin_provider/.env`, `Admin_provider/data/queue.json`): added in commit `28cbf9f` (2026-10-05). `print-service/client-update-2026-10-10.zip` (entry `client-update-2026-10-10/.env`; **no** queue file): added in commit `d6da6f6` (2026-10-12). Both are on `origin/main` and all remote branches. Counts only: 4 non-empty customer-phone fields and 5 non-empty customer-name fields in the queue file |
| Verification required | Whether each key is still active (Admin → Printer device list) **[NVE]**; which client outlet each key belongs to; how many distinct individuals the queue data concerns; whether the same data exists in other copies (the workspace has older project folders — risk R22 in the collaboration audit) |
| Potential business impact | A key holder can join the printer channel, receive KOT/bill payloads (which may include diner details) and report false print statuses, disrupting a client kitchen. Exposure of diners' personal data **[LGR]** |
| Recommended technical remediation | 1) Revoke both printer-device keys and issue new ones, installed on site; confirm the server rejects the old keys. 2) Remove the archives from the current tree and stop committing release bundles (`.gitignore` rule for `*.zip`, `*.exe`, `data/`). 3) History rewrite **only** after a management decision (MDR-11), coordinated with every clone and fork. 4) Build release packages from a clean, tagged checkout with a file-list check that excludes `.env` and `data/` |
| Recommended operational remediation | Inform the client of a key change and schedule the on-site update outside service hours; record the keys by name in a key register (never the value); review the other workspace copies |
| Responsible role | Technical Lead (keys, repository) · Managing Partner (client communication, legal assessment) |
| Priority | P0 |
| Suggested completion timeframe | Key revocation within 48 hours of approval; assessment within 7 days |
| Validation criteria | Old keys rejected (observed connection refusal); new keys in use; archives absent from `HEAD`; decision on history recorded; personal-data assessment filed |
| Incident response considerations | Preserve evidence (commit IDs, dates, visibility period) before any history change; the personal-data assessment decides whether notification duties apply **[LGR]**; do **not** contact diners or regulators without legal advice and Managing Partner approval |

### SR-02 — Order data sent to anonymous Socket.IO connections

| Field | Detail |
|---|---|
| Description | A socket connecting without a token is accepted with role `guest`; every socket joins the tenant room; three legacy events emit the full order object to that room |
| Evidence location | `restaurant-server/sockets/socket.js`: guest acceptance ~L128–140; `socket.join(rooms.tenant(...))` L159; legacy emits L414 (`new-order`), L438 (`order-status-updated`), L446 (`order-rejected`) |
| Verification required | Which order fields are present in the emitted object in production (diner name/phone, totals, payment status), confirmed on staging; whether any client app still listens to these events (prior audit says none); whether logs show unknown socket clients **[NVE]** |
| Potential business impact | Any internet user who knows the API address could receive a restaurant's live order stream, including diner details; this contradicts the stated privacy design (PII-stripped kitchen feed) |
| Recommended technical remediation | Remove the three legacy tenant-room emits (and other unused legacy events listed in `docs/system-design/22` R-02); add an automated test asserting that no order payload is emitted to the tenant room |
| Recommended operational remediation | Release through the normal QA and deployment gate; add regression R9 (kitchen/anonymous privacy) to every release |
| Responsible role | Technical Lead |
| Priority | P0 |
| Suggested completion timeframe | Within 1 week of approval |
| Validation criteria | Code review shows no order payload to the tenant room; test passes; a guest socket on staging receives no order events |
| Incident response considerations | Exploitation is unknown; include in the SR-06 exposure assessment, since the public repository makes the event names discoverable |

### SR-03 — Unauthenticated WhatsApp test route

| Field | Detail |
|---|---|
| Description | `GET /api/test-whatsapp/:phone` sends a WhatsApp bill message to any number, without authentication |
| Evidence location | `restaurant-server/server.js:151`; only CORS, compression, body parsing and input sanitising run before it (no auth middleware) |
| Verification required | Whether the route is reachable in production **[NVE]**; messaging-provider usage logs for unexpected sends **[NVE]** |
| Potential business impact | Messaging charges, spam under the business's sender identity, provider account suspension |
| Recommended technical remediation | Remove the route; if bill-by-WhatsApp is wanted, implement it as an authenticated staff action |
| Recommended operational remediation | Review the provider dashboard for unexpected usage; set a spending alert with the provider |
| Responsible role | Technical Lead |
| Priority | P0 |
| Suggested completion timeframe | Within 1 week of approval |
| Validation criteria | Production returns 404/401 for the route; provider usage reviewed and recorded |
| Incident response considerations | If unexpected sends are found, treat as an incident: preserve provider logs, assess cost and recipients |

### SR-04 — No visible signed client agreements

| Field | Detail |
|---|---|
| Description | No client agreement, SLA or data-processing terms exist in the repository; only draft clause blueprints (outside the repository) |
| Evidence location | Repository search for agreement/contract documents (none client-related); `docs/HOTEL_KHOAI_CHANGE_ROUND.md` shows active client delivery |
| Verification required | Whether a signed agreement with Client A exists anywhere (email, paper, drive) **[NVE]** |
| Potential business impact | Unclear liability, IP ownership, payment terms and data-protection roles; weak position in a dispute or data incident **[LGR]** |
| Recommended technical remediation | None (contractual) |
| Recommended operational remediation | Confirm Client A's status (MDR-08); counsel drafts the agreement, SLA schedule and data-processing addendum **[LGR]**; keep signed copies in the contract register |
| Responsible role | Managing Partner |
| Priority | P1 |
| Suggested completion timeframe | Status within 2 weeks; templates within 30 days **[MCR]** |
| Validation criteria | Signed agreement on file per client, or a documented, dated plan to obtain one |
| Incident response considerations | Data-processing terms decide who notifies whom in SR-01/SR-02 scenarios; counsel should consider this when assessing those risks **[LGR]** |

### SR-05 — No centralised support-ticket visibility

| Field | Detail |
|---|---|
| Description | The in-app support form stores tickets in the **client's own** database, with only "create" and "my tickets" endpoints and statuses OPEN/RESOLVED; eZentix Labs LLP has no console to list, assign or measure them |
| Evidence location | `restaurant-server/routes/supportRoutes.js` (two routes); `SupportTicket` schema in `restaurant-server/config/getModels.js` |
| Verification required | Whether support contacts are logged elsewhere today (WhatsApp, email) **[NVE]** |
| Potential business impact | Client issues missed or forgotten; security reports from clients may never reach the technical owner; no basis for SLAs |
| Recommended technical remediation | Later: route the in-app form to the chosen help desk (after MDR-06) |
| Recommended operational remediation | Immediately: one shared log for every support contact (date, client, issue, priority, owner, status); then select a help desk |
| Responsible role | Customer Support (interim: Technical Lead) |
| Priority | P2 (interim control immediately) |
| Suggested completion timeframe | Interim log within 1 week; tool within 60 days **[MCR]** |
| Validation criteria | Every contact in the past 30 days appears in the log with priority and outcome |
| Incident response considerations | Add a rule: any client report of suspicious behaviour is escalated to the incident lead the same day |

## 4. Related observations (no separate risk record)

| Observation | Evidence | Treatment |
|---|---|---|
| Deactivated staff can still open sockets in cloud mode; long-lived tokens | `sockets/socket.js:108–109` | Gap VG-07 (P1) |
| No security headers or rate limiting; CORS allows any origin | `server.js:89–90` | Gap VG-08 (P2) |
| Tracked Android `debug.keystore` | `delivery-app/android/app/debug.keystore` | Normally a standard development keystore; confirm that release builds use a separate, company-held key **[NVE]** |
| Real `.env` files present in local working folders (not tracked) | Directory listing | Not read; keep them out of screen-shares and archives |

## 5. Sequencing

```mermaid
flowchart TD
    A["Management decision on repository visibility - MDR-23"] --> B["Preserve evidence: commits, dates, visibility and traffic data"]
    B --> C["Confirm a verified backup exists - VG-06"]
    C --> D["Revoke and reissue printer keys - SR-01"]
    C --> E["Remove legacy socket emits and test route - SR-02, SR-03"]
    D --> F["Personal-data exposure assessment with counsel"]
    E --> F
    F --> G{"Notification duty identified?"}
    G -- "Yes" --> H["Approved communications per checklist 04"]
    G -- "No" --> I["Record reasoning and close"]
    H --> I
    I --> J["Decide on git history clean-up - MDR-11"]
```

## 6. Approval

| Role | Name | Decision (approve / amend / reject) | Date |
|---|---|---|---|
| Managing Partner | **[MCR]** | | |
| Technical Lead | **[MCR]** | | |
