# 12 — Phase 1 security verification

**[LOCAL]** All checks ran locally on synthetic data. Script:
`docs/performance-audit/benchmarks/security-verify.mjs`. Raw results:
`benchmarks/results/before-security.json` (unmodified code) and `after-security.json` (Phase 1).

## Setup

* One in-memory MongoDB replica set (127.0.0.1 only) with **two restaurants = two databases**
  (`zen_sec_restaurant_a`, `zen_sec_restaurant_b`), each served by **its own real
  `restaurant-server` process**. That is how the product isolates restaurants: one deployment,
  one `MONGO_URI` (CLAUDE.md rule 1).
* The repo `.env` was not loaded (cwd outside the repo). Twilio, PhonePe, MSG91 and Cloudinary
  variables were stripped, so **no real message, payment or upload could be sent**. A throwaway,
  locally generated Firebase key satisfied the import-time init.
* Real `socket.io-client` sockets, each recording **every event it receives**:
  restaurant A: unauthenticated guest, the order-owning customer, another customer, admin,
  waiter, chef, a waiter that gets deactivated mid-test, an already-inactive waiter, an inactive
  customer, a forged JWT. Restaurant B: admin, waiter, chef, guest.
* Flows in A (real HTTP): customer places a dine-in order (with name and phone) → waiter accepts
  (0-min window → kitchen, KOT) → chef READY → waiter SERVED; a second order placed and cancelled by
  the customer. Subscription attempts: the owner joins its order rooms; another customer, the
  guest (no token, then a forged guest token) and the chef try to join the owner's order room.
* PII markers: the customer's exact phone number and name; for the chef also `paymentStatus` and
  `"total":`.

## Results

| # | Area | Check | Before | **After** |
|---|---|---|---|---|
| 0 | flow | order lifecycle works (201 / 200 / 200 / 200, cancel 200) | PASS | **PASS** |
| 1 | guest | unauthenticated guest receives no order event | FAIL (`new-order`, `order-status-updated`, `order-rejected`) | **PASS** (0 events) |
| 2 | guest | guest never receives the customer's phone | FAIL | **PASS** |
| 3 | guest | guest never receives the customer's name | FAIL | **PASS** |
| 4 | customer | owner still receives its own status updates (order room) | PASS | **PASS** (`order:confirmed`, `order:status_changed`, `order:cancelled`) |
| 5 | customer | another customer receives nothing about the order | FAIL (via the tenant room) | **PASS** (0 events) |
| 6 | customer | another customer can't read the order over REST | PASS (403) | **PASS** (403) |
| 7 | customer | guest with no token can't read an order over REST | OPEN (200) | **OPEN (200)**: pre-existing, out of Phase 1 scope, see below |
| 8 | customer | owner can read the order over REST | PASS | **PASS** |
| 9 | chef | chef receives the kitchen feed (`kot:created`, `order:status_changed`) | PASS | **PASS** |
| 10 | chef | chef never receives the customer's phone | FAIL | **PASS** |
| 11 | chef | chef never receives the customer's name | FAIL | **PASS** |
| 12 | chef | chef never receives payment status / totals | FAIL | **PASS** |
| 13 | chef | chef can't join an order room | PASS | **PASS** |
| 14 | waiter | waiter receives the staff feed | PASS | **PASS** |
| 15 | admin | admin receives the staff feed (`order:new`, `order:confirmed`, `order:status_changed`, `kot:created`, `order:cancelled`) | PASS | **PASS** |
| 16 | auth | inactive waiter refused at handshake | FAIL (connected) | **PASS** (`account inactive`) |
| 17 | auth | inactive customer refused at handshake | FAIL (connected) | **PASS** |
| 18 | auth | forged / invalid JWT refused | PASS | **PASS** (`invalid signature`) |
| 19 | auth | inactive customer refused over REST (unchanged) | PASS (403) | **PASS** (403) |
| 20 | auth | deactivating a connected waiter ends its live socket | FAIL (kept receiving the staff feed) | **PASS** (`auth:session_ended`, then server disconnect) |
| 21 | auth | deactivated waiter can't reconnect | FAIL | **PASS** |
| 22 | auth | active users connect normally | PASS | **PASS** |
| 23 | isolation | restaurant B sockets (admin/waiter/chef/guest) receive nothing from A | PASS | **PASS** |
| 24 | isolation | restaurant B's admin can't read A's order | PASS (404) | **PASS** (404) |
| 25 | whatsapp | no token → 401 | FAIL (200, would send) | **PASS** |
| 26 | whatsapp | customer / waiter / chef → 403 | FAIL | **PASS** |
| 27 | whatsapp | admin + invalid phone → 400 | FAIL | **PASS** |
| 28 | whatsapp | admin test send works, then rate-limited | FAIL | **PASS** (`200,200,200,200,429,429,429`; the earlier invalid-phone call counted as the 5th) |
| | | **Summary** | **13 pass / 15 fail / 1 open** | **28 pass / 0 fail / 1 open** |

### Events actually received, after Phase 1 (restaurant A)

| Socket | Events |
|---|---|
| guest | — (none) |
| owner customer | `order:confirmed`, `order:status_changed`, `order:cancelled` |
| other customer | — (none) |
| admin / waiter | `order:new`, `order-approval-request`, `order:confirmed`, `kot:created`, `kot-print`, `order:status_changed`, `order:cancelled` |
| chef | `kot:created`, `order:status_changed`, `order:cancelled` (kitchen-safe payloads) |
| waiter being deactivated | staff feed, then `auth:session_ended` → disconnected |
| inactive waiter / inactive customer / forged JWT | refused at handshake |
| restaurant B: admin, waiter, chef, guest | — (none) |

## Restaurant isolation

Isolation is **per deployment**. Each restaurant is a separate server process with its own
`MONGO_URI`; there is no multi-tenant resolution from requests (removed on purpose, CLAUDE.md
rule 1). Verified: B's sockets received nothing from A's flows, and B's admin token got 404 for
A's order on B's server. *Not separately tested:* a token from A presented to B's server should fail,
because `protect` and the handshake look the user up in B's own database, where that user ID
doesn't exist. If both restaurants ever share a `JWT_SECRET` *and* copy user documents,
that is not Phase 1's concern but worth noting for the future multi-restaurant design.

## Open finding (not fixed: needs an owner decision)

**REST `GET /api/orders/:id` without a token returns the full order**, including the populated
customer name, phone and email (`controllers/orderController.js getOrderById` →
`assertCanViewOrder`, whose guest branch only checks a token *if one is sent*: "soft-check",
by design, for an older customer app). Phase 1 removed the main way order IDs leaked (every socket
used to receive them), but the IDs still appear in customer-facing URLs. Suggested fix, for
approval: require an authenticated owner/staff **or** a valid guest token (the app stores
`guestAccessToken`), and return 404 otherwise. First confirm that the customer app's
order/payment-return pages always send one of the two.

## What was not verified locally

* Real devices, real networks, Render's proxy and Atlas. The production smoke test is in 13 §4.
* Old installed PWA builds: they can't depend on the removed events (no app ever listened to them),
  but an old admin build keeps calling the full dashboard until staff reload. That is harmless.
