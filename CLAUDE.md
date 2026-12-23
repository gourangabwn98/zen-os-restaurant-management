# CLAUDE.md

Guidance for Claude Code (or any AI agent) working in this repository.
Read this before making changes — several of the rules below exist because
the exact mistake they describe already happened once in this codebase.

## What this is

A restaurant management system built around **one backend and one shared
MongoDB database**, with five separate frontends talking to it:

```
Restaurant-Management-System/
├── restaurant-server/   Node/Express + Socket.IO + Mongoose — the ONLY backend
├── admin/               React/Vite — menu, tables, inventory, employees, settings
├── customer/            React/Vite — QR/table ordering, guest or logged-in
├── waiter/               React/Vite — floor operations (tables, orders, confirm, bill)
├── kitchen/              React/Vite — chef login, live KOT board, alert sound
├── print-service/        Node CLI (no build step) — bridges the backend to physical printers
├── README.md
└── CLAUDE.md             (this file)
```

**Do not create a sixth backend, a second database, or a duplicate auth
system for any role.** Every app above authenticates against the same
`User` collection and talks to the same REST/Socket.IO API.

## Non-negotiable architectural rules

1. **Single-restaurant mode.** The backend always connects to exactly one
   database (`MONGO_URI`). There is no multi-tenant header/slug resolution
   — that used to exist (`x-restaurant-db`, `x-restaurant-slug`, a "DAB"
   lookup service) and was **deliberately removed** because it caused
   admin/customer/waiter to silently read and write different databases.
   If you ever see code trying to resolve a tenant from a request header or
   a `mongoUri` sent by a client, that is regressing a fixed bug — delete
   it, don't extend it.
2. **The backend is authoritative for**: price, order status, order
   source, payment status, employee role, and stock levels. Never trust
   any of these when they arrive from a client. Every write path that sets
   one of these fields should be re-derived server-side, not copied from
   `req.body`.
3. **Employees are `User` documents**, not a separate directory. `role` is
   one of `admin | manager | waiter | chef | customer`. An admin creates
   manager/waiter/chef accounts via `Admin → Employees`; there is no public
   employee signup anywhere. A **manager** signs in to the admin app but only
   gets Orders, Invoices, Tables, Inventory, Employees, Menu and Help
   (`utils/roles.js`; routes in those areas use `requireManagement`, everything
   else stays `requireAdmin`). In orders a manager follows `TRANSITION_ROLES`
   (no admin any-status override) and is recorded as source/actor `ADMIN`. A
   manager can only manage waiter/chef/other staff — never another manager's
   or the admin's record (`middleware/managerScope.js`). A legacy `Chef` model / `chefRoutes.js` /
   `ChefsPage.jsx` still exists, unused, left in place for safety — do not
   build new features on it.
4. **Order status is a strict state machine** (`utils/orderStateMachine.js`):
   ```
   AWAITING_PAYMENT → PENDING_CONFIRMATION → CONFIRMED → PREPARING → READY → DELIVERED → COMPLETED
          ↘ CANCELLED            ↘ CANCELLED (only from the first three states)
   ```
   `AWAITING_PAYMENT` is the pay-first entry state (customer paying online
   under `RestaurantProfile.paymentMode` ONLINE/BOTH, PhonePe configured —
   `utils/paymentMode.js`). Only a checksum-verified payment moves it on
   (role `system`, `orderService.promotePaidOrder`); unpaid ones are
   cancelled at `paymentDeadline`. It is hidden from waiters and the kitchen
   and must not join a table session until paid.
   **Order flow:** waiter/admin orders start `CONFIRMED` ("Placed");
   customer orders start `PENDING_CONFIRMATION` ("Awaiting confirmation")
   until a waiter/admin accepts them (`confirmOrderTx` → `CONFIRMED`). A
   Placed order is editable by anyone allowed (`orderService.modifyOrderItemsTx`
   — server re-prices, optimistic `revision`). Once `stockDeducted`, only an
   staff (admin/manager/waiter — never a chef or customer) may still edit, and
   only while `PREPARING`/`READY`/`DELIVERED` and the bill is open:
   `modifySentOrderTx` re-prices, gives back the old
   `stockDeductions` and deducts the new items (`inventoryService.restockEditedOrder`),
   and creates a `KOTChangeJob` change slip listing only the differences —
   all in one transaction. Items added to a `READY`/`DELIVERED` order move it
   back to `PREPARING` in that same write (`REOPEN_ON_ADD_FROM`; status is
   per order and the Kitchen app only lists PREPARING/READY) — same order
   number, not a new order. This is not a manual transition.
   At `autoPrepareAt` (`RestaurantProfile.editWindowMinutes`, default 3) the
   timer (role `system`) — or "Start preparing" by staff/chef — runs
   `orderService.sendToKitchenTx`: `CONFIRMED → PREPARING` with the stock
   deduction and the KOT in one transaction. **Every** `→ PREPARING` path goes
   through it (see `transitionOrderStatusTx`), and the Kitchen app only
   lists `PREPARING`/`READY`.
   Every allowed transition has an explicit role list in
   `TRANSITION_ROLES`. A chef may **only** do
   `CONFIRMED→PREPARING` and `PREPARING→READY` — nothing else, and is
   explicitly blocked from placing orders at all. If you add a new
   transition or role, add it there, not as an ad-hoc check somewhere else.
5. **KOT/bill print jobs are idempotent by construction**: `KOTJob` has a
   unique index on `order` (one KOT ever, per order); an order edited after
   its KOT gets `KOTChangeJob` slips instead, unique on `{order, revision}`
   and printed as `jobType: "KOT"` (they must be listed in BOTH print-queue
   reads — the `get-queue` socket ack and `GET /admin/printer/queue` — or the
   print-service drops them as "no longer on the server"). Every job status
   change goes through an atomic conditional `findOneAndUpdate`, never a
   plain `save()`. Follow this pattern for any new background job type.

## The single most important gotcha in this codebase

**Never hardcode a status/type/payment string. Always import the canonical
enum.** This system went through an early rename (`Placed→CONFIRMED`,
`Paid→PAID`, `Dining→DINE_IN`, etc.) and a full sweep later found **~28
separate places in one admin file alone** still comparing against the old
strings — silently breaking the status filter, the type filter, two
separate "mark paid" controls, two separate "change status" controls, the
table-occupancy board, and every revenue statistic on the page, all at
once. None of it threw an error; it just matched nothing, forever.

If you're about to write `status === "something"` or `paymentStatus ===
"something"`, first check `restaurant-server/utils/orderStateMachine.js`
for the real values:
- Order status: `AWAITING_PAYMENT | PENDING_CONFIRMATION | CONFIRMED | PREPARING | READY | DELIVERED | COMPLETED | CANCELLED`
- Order type: `DINE_IN | TAKEAWAY | ONLINE`
- Payment status: `PENDING_VERIFICATION | PAID | FAILED`
- Payment method: `Cash | Online | Both` (this one genuinely is mixed-case — don't "fix" it).
  `Both` = staff collected part cash, part online: only staff may record it,
  one bill at a time, with `Order.paymentSplit { cash, online }` validated by
  `utils/paymentMode.js parsePaymentSplit` to add up to `total` exactly.
  Customers still choose only `PAYMENT_METHODS` (Cash/Online). Any report that
  splits money by method must add a `Both` order's two parts to Cash and Online.
- Food type (`MenuItem.tag`): `Veg | Non Veg | Others` (`utils/foodTypes.js`);
  `Others` (cigarettes, cold drinks, misc.) shows no veg/non-veg mark.

## Socket.IO room architecture

`restaurant-server/sockets/socket.js` + `utils/tenantKey.js`. Rooms are
scoped by role, **not just for organization but for data protection**:

| Room | Who joins | Carries |
|---|---|---|
| `tenant:{key}` | everyone connected | general presence |
| `tenant:{key}:staff` | admin, manager, waiter | full order data, **payment status, guest name/phone** |
| `tenant:{key}:kitchen` | admin, chef | KOT/status events, **PII-stripped** |
| `tenant:{key}:printers` | print-service (auth'd by a `PrinterDevice` key, not a JWT) | print job payloads |
| `tenant:{key}:order:{id}` | the specific customer/guest tracking that order | that order's updates only |
| `tenant:{key}:user:{id}` | one admin/waiter's own sockets | "Call waiter" rings for that waiter only (never the whole staff room) |

**A chef socket must never join the `staff` room.** This was a real bug —
chef sockets originally joined nothing, so the entire Kitchen app's
realtime feed silently never fired. The fix was a dedicated `kitchen` room
with a hand-stripped payload (`toKitchenSafeOrder`-style helper), not
adding chef to the existing `staff` room. If you add a new staff-room
event that a chef also needs, mirror it into the kitchen room with the
sensitive fields removed — don't just widen `isStaff`.

## Payment

Two payment paths, in priority order:

**1. PhonePe Payment Gateway (`services/paymentService.js`, `/api/payments/*`).**
Hosted `PAY_PAGE` checkout, salt-key (`X-VERIFY`) flow. Credentials
(`PHONEPE_MERCHANT_ID`, `PHONEPE_SALT_KEY`, `PHONEPE_SALT_INDEX`,
`PHONEPE_ENV`) live in the **backend `.env`** — the salt key is a secret,
same category as `JWT_SECRET`, so it does **not** go on `RestaurantProfile`.
The public profile endpoint exposes only a derived boolean
`phonePeEnabled`; the customer app shows "Pay with PhonePe" when it's true.
Flow: customer hits `POST /api/payments/phonepe/initiate` → we call
PhonePe `/pg/v1/pay` with a per-attempt `merchantTransactionId` and an
amount **re-derived from `order.total` server-side** (never the client) →
customer is redirected to PhonePe → PhonePe reports the outcome via a
server-to-server callback (`POST /api/payments/phonepe/callback`) and/or
our own signed status query (`GET /pg/v1/status/...`, triggered by the
customer's `GET /api/payments/phonepe/status/:orderId` poll on return).

**The redirect landing back on our URL is never proof of payment** — same
principle as the old UPI rule. An order's `paymentStatus` becomes `PAID`
automatically **only** when a checksum-verified PhonePe result reports
`PAYMENT_SUCCESS`, applied via `applyPhonePeResult()` — a single atomic
conditional `findOneAndUpdate` (`payment.state != SUCCESS → SUCCESS`),
never check-then-save, so callback + poll + admin re-check racing each
other is safe (mirrors the `KOTJob` idempotency pattern). A `FAILED`
gateway attempt deliberately leaves `paymentStatus` at
`PENDING_VERIFICATION` so cash / a retry still works. A `PAYMENT_SUCCESS`
is applied only if PhonePe's amount equals `order.payment.amount` AND that
still equals the order's current total (`checkPaidAmount`, re-asserted in the
update filter); otherwise the attempt becomes `AMOUNT_MISMATCH` — never PAID,
final, needs a person. `SUCCESS` and `AMOUNT_MISMATCH` are final
(`isFinalAttemptState`); no later callback/poll changes them. `PHONEPE_ENV` is
read only through `utils/phonePeEnv.js` (an unknown value disables the
gateway — never guess the sandbox). `order.payment`
(sub-doc: `provider`, `merchantTransactionId`, `phonepeTransactionId`,
`state`, `amount`, `raw`) is the gateway attempt's own lifecycle — do not
confuse `payment.state` with the order's `paymentStatus`. The callback
route has no JWT — it is authenticated solely by verifying `X-VERIFY`
against the raw body with a constant-time compare; reject a mismatch.

**1b. Standard Checkout V2 (opt-in, `PHONEPE_API_VERSION=V2`).** Same module,
same contract. OAuth client credentials (`PHONEPE_CLIENT_ID/SECRET/VERSION`)
replace the salt key; V1 stays the default. `POST /api/payments/phonepe/webhook`
is authenticated by `Authorization: SHA256(PHONEPE_WEBHOOK_USERNAME:PASSWORD)`
(constant-time) — and even then the body only says *which* order/refund
changed: the outcome is re-read from PhonePe's status API and applied through
`applyPhonePeResult` / `applyRefundState`. Unreachable PhonePe → 503 so it
retries; the verification call is capped at 3 s (PhonePe wants a 2xx in 3–5 s). V2 polls PENDING attempts on PhonePe's UAT schedule (22 s, then 3/6/10/30/60 s), checks status identity (merchantOrderId, currency, amount) and only COMPLETED can ever promote an order. Reference + Render variables: `docs/phonepe-integration/PHONEPE_V2_PRODUCTION_DEPLOYMENT.md`; dashboard form: `PHONEPE_DASHBOARD_WEBHOOK_SETUP.md`.

**Attempts, late/duplicate money and refunds.** Every gateway attempt is its own
`PaymentAttempt` row (`Order.payment` just mirrors the latest), so a retry never
hides an earlier attempt that still succeeds; a callback/webhook/tick matches
ANY attempt id. Money that arrives for a CANCELLED order, a second time, or for
the wrong amount is recorded (`Order.paymentRecon`, shown in Admin → Invoices →
"Payment review") and **never** moves the order's status or reaches the kitchen.
`services/paymentReconService.js` owns the back-off reconciliation tick, the
Admin re-check and the refund workflow (admin-only, full amount, one live refund
per payment — unique `activeKey`). Don't add a path that marks PAID or refunds
without going through `applyPhonePeResult` / `requestRefund`. A V1 callback
returns 5xx when WE fail (PhonePe retries); never 200 for an unrecorded payment.
See `docs/phonepe-integration/PAYMENT_RECONCILIATION.md`.

**Payment mode (`RestaurantProfile.paymentMode`, `utils/paymentMode.js`).** `CASH` (the
default when unset/unknown) | `ONLINE` | `BOTH`. `paymentOptions()` is the single
source for what a customer may do; the profile API, `placeOrderTx` and
`POST /payments/phonepe/initiate` all use it, re-reading the mode from the database
every time. **Online without a configured PhonePe is UNAVAILABLE — never silently
cash:** ONLINE → customer orders get 503 `PAYMENT_ONLINE_UNAVAILABLE`; BOTH → cash
only. Admin can't save ONLINE while PhonePe is unconfigured (409 + the missing env
variable names; `phonePeConfigStatus()`, shown only to admin/manager). The canonical
customer/admin payment state is derived, never stored: `utils/paymentDisplayState.js`
(`displayState`, `canRetry`). Retrying = a new attempt on the SAME order, only after a
failure, or after a pending attempt is >2 min old and PhonePe still doesn't say paid.

**2. UPI deep link (fallback, when PhonePe is off).**
`RestaurantProfile.upiId` / `upiPayeeName` are admin-configurable
(`Admin → Profile → Payment`), stored in the database (an admin changes
them without a redeploy). The customer app builds a raw `upi://pay?...`
deep link client-side. **Opening the UPI app is never treated as proof of
payment** — those orders stay at `PENDING_VERIFICATION` until an explicit
admin/waiter action (`PATCH /admin/orders/:id/payment`), which validates
the value against the enum strictly (reject anything else, don't silently
accept it). That manual action still exists and is still authoritative for
both paths.

Do **not** add a second/third gateway by copying this — if you must,
extend `paymentService.js` with the same "verified result only, atomic
apply" contract. No gateway may ever mark an order `PAID` on anything less
than a checksum-verified success.

## Coupons

`services/couponService.js` (`/api/coupons`, `Admin → Coupons`). A coupon is
live only while `isActive` and `startsAt <= now <= endsAt` by the **server**
clock — only live ones are listed to customers or accepted at order time.
The customer sends only `couponCode`; `placeOrderTx` validates it against
the server-priced subtotal (`resolveCouponForOrder`) and stores a snapshot
on `Order.coupon`. The discount is computed only in `utils/pricing.js`
(`computeCouponDiscount`, GST on the discounted amount); every re-price
(`modifyOrderItemsTx`, admin `addItemsToOrder`) must pass `order.coupon` to
`computeTotals`, or an edit silently wipes the discount. Staff orders take
no coupon. Never accept a discount amount from a client.
`Coupon.audience` (`ALL | REGISTERED | GUEST`, "registered" = request has a
logged-in user) is enforced both when listing and in `resolveCouponForOrder`
— hiding it in the UI alone is not enough. Announcing a coupon by push goes
through `couponOfferService.js`, which reuses the Offers broadcast (scheduled
for `startsAt`); keep that out of `couponService.js`, which orderService
imports and must not load Firebase Admin.

## Menu items page (menu times, sold out, import)

Customer visibility stays one rule (`services/menuScheduleService.js`):
`isAvailable` AND category schedule AND item schedule. Schedules may carry
`days` (0 = Sun) and `startDate/endDate`; an overnight window belongs to the
day it starts. Always pass `ctx.clock` (not bare minutes) to `isScheduleActive`.
- **Menu times** (`MenuTime`, `services/menuTimeService.js`) are named windows.
  Assigning a category COPIES the window onto `category.schedule`; editing a menu
  time re-copies it in the same transaction. Enforcement never reads `MenuTime`.
- **Sold out today** = `isAvailable:false` + `soldOutUntil` (next
  `RestaurantProfile.businessDayEndsAt`). Expired ones are switched back on by
  `restoreSoldOutItems`, run at the start of `getScheduleContext` — i.e. before
  every menu read and order pricing. No timer; don't move it out of there. An
  explicit On/Off (`PUT /menu/:id` with `isAvailable`, `/toggle`) clears it, so
  the item form only sends `isAvailable` when it actually changed.
- **Import** (`utils/menuImportParser.js`) only produces candidate rows; nothing
  is written until the admin-reviewed `POST /menu/import` (`commitImport`).
  Photos/PDFs reuse the purchase-import OCR (`utils/purchaseImportExtract.js`).
- **Bulk edit** computes prices server-side (`pricePercent`); never accept a
  price from the client for many items.
- Diner `tags` are display/filter only; `tag` (Veg / Non Veg) stays authoritative.
  So is `foodType` (Veg / Egg / Non-veg) — display only.
- **Sections** (`MenuItem.category`) and their order live ONLY in
  `utils/menuSections.js`; subcategories are derived from items
  (`GET /menu/structure`, `services/menuStructureService.js`). The old extra
  `categories` list was removed — an item is in one section. "Chef's Pick" is
  shown as "Khoai Signature" (flag/key `isChefsPick`/`CHEFS_PICKS` unchanged).
- **Add-ons**: at most `ADDONS_MAX` (1) per item, `type` from `ADDON_TYPES`.
  Lines carry only `addonIds`; `utils/pricing.js` prices and snapshots them.
  Show `name` + `size` through `nameWithSize` (most names already contain the
  size). The kitchen feed/KOT shows add-on names, never prices.
- Bulk menu load: `scripts/importMenu.js` (dry run first; switches old items
  off, never deletes unless `--remove-old`).

## Home delivery (riders)

`services/deliveryService.js`, models in `config/deliveryModels.js`, rules in
`utils/delivery.js` + `utils/deliveryStateMachine.js`, routes `/api/delivery`.
Design: `docs/delivery/`. Riders are `User` role `delivery` (Admin → Employees,
same OTP login; `requireDelivery`); they are NOT staff — they join only their own
`user:{id}` room, never `staff`/`kitchen`.
- Delivery (`ONLINE`) customer orders carry `Order.deliveryAddress`, validated
  inside `RestaurantProfile.deliveryRange`. Payment follows
  `RestaurantProfile.delivery.payment` (`codEnabled`, `onlineEnabled`,
  `defaultMethod`; rules only in `utils/delivery.js`). COD is the default and is
  stored as `paymentMethod: Cash`. Online uses pay-first PhonePe. Dine-in and
  takeaway keep `paymentMode` unchanged. Delivery settings change only through
  `PATCH /api/delivery/admin/settings`, and the profile save ignores `delivery`.
- **COD custody is not payment.** At the OTP drop the rider confirms the cash,
  and the amount must equal the server's `order.total`. That writes one
  `CodCollection` (unique on `order`) in the hand-over transaction. The order
  stays `PENDING_VERIFICATION`, because a rider never marks anything PAID. Only
  an admin/manager "Verify hand-in" marks it PAID, through the existing
  `billingService.settleBills`. Don't add a second path that writes payment.
- One `DeliveryJob` per order (unique), created when the order reaches CONFIRMED
  (immediate hook + `runDeliveryTick` reconciliation). The delivery lifecycle is
  separate from the order's: pickup needs order READY; the OTP drop moves the
  order READY → DELIVERED with role `delivery` (`TRANSITION_ROLES`) in the same
  transaction as the job and the capacity release.
- **Accept = one transaction**: offer SENT→WON, capacity `$inc` guarded by
  `activeCount < capacity`, job SEARCHING→ASSIGNED. Never split it; never check
  capacity outside that filter. Every capacity change also bumps `capVersion`.
- Service functions return `effects`; only `services/deliveryRealtime.js`
  publishes them (after commit). Offers carry no customer name/phone/address;
  tracking rooms carry no OTP/phone; GPS breadcrumbs are stored only while the
  rider has an active job (TTL 7 days).

## OTP / SMS provider selection

`restaurant-server/utils/sendOTP.js` **auto-detects** the provider from
whichever credentials are actually present (Twilio checked first, then
MSG91, then a console-only fallback that doesn't send real SMS). This used
to be hardcoded to `NODE_ENV === "production" ? "msg91" : "console"`,
which broke OTP login entirely for any deployment that only had Twilio
configured. Don't reintroduce an `NODE_ENV`-based provider switch — if you
add a third provider, add it to the same auto-detect chain in
`resolveProvider()`.

Employee (waiter/chef) login and admin login share the same
`/auth/employee/*` and `/auth/waiter/*` endpoints — the latter are kept as
route aliases pointing at the same controller functions for backward
compatibility. Don't duplicate the OTP send/verify logic for a new role;
the existing functions already look up the `User` by phone and return
whatever role that account has.

## Inventory

`services/inventoryService.js`. Stock is deducted **once per order**, when
it is sent to the kitchen (`orderService.sendToKitchenTx`) — and re-counted
only when an admin/manager edits it afterwards (`restockEditedOrder`: old
`stockDeductions` back, new items deducted, same transaction as the change),
inside the same MongoDB transaction as the KOT job creation — guarded by an atomic `stockDeducted: false → true` flag
plus per-ingredient atomic decrements (`currentStock: {$gte: qty}`) so
concurrent confirms can't oversell. If you touch sending to the kitchen, keep
deduction and KOT creation in the same transaction; splitting them apart
reopens the "order confirmed but stock never moved" failure mode.

**Units and making cost.** A recipe line may use any unit convertible to its
stock item's unit (100 ml of Milk stocked in `l` deducts 0.1 l). All
conversion goes through `utils/units.js` — never compare unit strings or
multiply by 1000 inline. `InventoryItem.costPrice` is ₹ per the item's own
unit. Making cost is computed only by `utils/recipeCost.js` (STOCK lines:
cost price × converted qty; CUSTOM lines: the admin-entered price, never
deducted). A stock item with no cost price is reported as missing, never as
₹0. `deductStockForOrder` snapshots each line's cost onto
`Order.items[].makingCost` so a later price/recipe change never rewrites a
past sale; Insights (`services/insightsService.js`) uses that snapshot.
Revenue for Insights = PAID and not CANCELLED, item revenue = line price × qty.

Low-stock alerts must fire from **every** path that changes stock,
including the order-confirmation deduction path — this was a real gap
(manual adjustment/wastage alerted correctly, but the actual KOT-triggered
deduction didn't) that's now fixed via `deductStockForOrder` returning an
`alerts` array that callers emit via `emitInventoryAlert`.

## Duty (attendance) and duty history

Duty = an OPEN `AttendanceSession` (`services/attendanceService.js`). It ends
**only** on an explicit action: the employee's "End duty" or an admin's
"Off shift" (`setEmployeeShift`). There used to be a heartbeat sweep that
closed sessions after ~5 min without a heartbeat — a sleeping phone, a
backgrounded app or a dropped network all stop heartbeats, so staff kept
going OFF by themselves. It is deliberately no longer scheduled; don't bring
it back. A failed duty read in a frontend must keep the last known state,
never show OFF.

Every real ON/OFF writes one append-only `DutyHistory` record (who:
`source` SELF/ADMIN + `changedBy` actor; unique `{session, action, at}` so a
retry can't duplicate; model-level hooks block updates/deletes). An admin
break (`setEmployeeShift` ON_BREAK) writes a BREAK record and needs a
non-blank reason; it is only allowed while ON duty and never closes the
session — BREAK is not OFF_DUTY. An employee's own break, heartbeats,
disconnects and "already on duty" resumes write nothing. Any new
path that opens or closes a session must pass `DutyHistory` + `actor` to
`startDuty`/`endDuty`. History days are the restaurant's calendar day
(`RestaurantProfile.timezone`, via `employeeService.resolveRange`).

## Print service

Runs **on-premises**, never as a cloud deployment — it needs to be on the
same LAN as (or physically attached to) the printers. Authenticates to the
backend via a long-lived `PrinterDevice` key (hashed server-side), not a
staff JWT — an unattended background process shouldn't hold staff-level
credentials. On every connect/reconnect it pulls the backend's current
queue and reconciles against its own disk-persisted local queue, keyed by
the backend's own job `_id` — this is what makes "never print the same job
twice, never lose a job across a restart" actually true; don't replace it
with a purely event-driven push model.

USB printing goes through the Windows print **share** (`copy /b file
\\localhost\ShareName`), not the `printer` npm package — that package is a
native addon with a broken dependency tree and needs a C++ build
toolchain. Don't reintroduce it. A printer with no Windows driver (generic
WinUSB device, e.g. POS-58/80 boards) uses `type: "USB_DIRECT"`
(`drivers/usbDirectDriver.js`, the `usb` v3 package — prebuilt N-API
binary, no toolchain); the packaged .exe loads it from `node_modules/` next
to itself.

## Offline Edition (deployment modes)

Design and status: `docs/offline-edition/` (02 architecture, 10 status, 11 setup/recovery).
`config/deploymentMode.js` is the only place that reads `DEPLOYMENT_MODE`:
unset = `CLOUD_PRIMARY` (production, unchanged); `LOCAL`/`LOCAL_PRIMARY` = the
restaurant PC is the **only writer**, against a MongoDB replica set on
127.0.0.1. An unknown value stops the server. Never compare the raw string
elsewhere. Every Offline Edition path (`local/*`, `/local/health`, the app
servers, the DNS skip in `server.js`) must stay off in cloud mode.
- `config/localModeCheck.js` refuses LOCAL with `+srv`/remote/no-`replicaSet`
  URIs, the sandbox JWT secret, or `OTP_DEV_ECHO`. Don't relax these.
- LAN-only routes decide from `req.socket.remoteAddress` (`local/lanOnly.js`),
  never `X-Forwarded-For`.
- **Staff auth in LOCAL (O2, doc 18)**: admin/manager/inventory/waiter/chef sign in ONLY with
  phone + PIN on an admin-approved `StaffDevice` (`services/localAuthService.js`,
  `config/localAuthModels.js`, kept out of getModels.js). `checkLocalToken` runs on every request and
  socket handshake. Never cache it, or revoke stops being immediate. OTP/Firebase staff routes are
  gated by `local/staffLoginGate.js`. PINs are hashed only via `utils/localPin.js` (pepper in .env).
  `LocalAuthEvent` is append-only. Never log a PIN or device secret.
- The cloud is a read-only mirror. No multi-master writes, and no production
  cloud sync until separately approved. Phases after O1 need explicit approval.

## Conventions to follow when adding features

- **Services layer, thin controllers.** Business logic lives in
  `services/*.js` (pure-ish functions taking `{ models, ...args }`);
  controllers are a thin HTTP wrapper that calls a service and maps errors
  (`err.statusCode || 500`); routes wire RBAC middleware
  (`middleware/rbac.js`: `requireAdmin`, `requireManagement`, `requireStaff`,
  `requireKitchen`, `requireEmployee`).
- **Audit/actor fields**: use `buildActor(user)` (in
  `services/orderService.js`) for any "who did this" field. Note
  `getSourceFromUser` (order source: CUSTOMER/WAITER/ADMIN only) is
  deliberately narrower than the actor-role logic used for
  `preparedBy`/`readyBy`/etc. (which also includes CHEF) — getting these
  confused mis-attributes a chef's action as a customer's.
- **Idempotency via atomic conditional updates + unique indexes**, not
  in-memory locks or "check then write" — every background job
  (KOTJob, BillPrintJob, table sessions) follows this pattern.
- **Keep frontend dependencies minimal.** No state-management library, no
  UI kit, no CSS framework — hand-rolled inline styles and small shared
  components throughout. This is intentional, not an oversight; match it.
- **Restaurant-level configuration lives in the database**
  (`RestaurantProfile`: UPI ID, GST rate, service charge, banners, printer
  IPs), not environment variables — an admin needs to change these without
  a redeploy.

## Commands

```
# Backend
cd restaurant-server && npm install && npm start
cd restaurant-server && for f in test/*.test.js; do node "$f"; done   # no jest — plain Node + assert

# Any frontend (admin / customer / waiter / kitchen)
cd <app> && npm install && npm run dev     # dev server
cd <app> && npm run build                  # production build — this is the correctness gate; no test suite

# Print service (runs on-premises, not in this repo's CI/deploy)
cd print-service && npm install && npm test    # has a real npm test script chaining all suites
cd print-service && npm start
```

## Environment variables

Every app has a `.env.example` — copy to `.env`, fill in real values,
never commit the real file. See each app's `.env.example` for the full
list; the backend's covers `MONGO_URI`, `JWT_SECRET`, Firebase (customer +
admin login), Cloudinary (images), Twilio/MSG91 (employee OTP + WhatsApp),
PhonePe (`PHONEPE_*` + `PUBLIC_API_URL` for the gateway callback URL, plus
the already-present `CLIENT_URL` for the post-payment redirect).

## Before touching these files, read them fully first

- `restaurant-server/utils/orderStateMachine.js` — the transition/role map
- `restaurant-server/services/orderService.js` — order lifecycle + actor logic
- `restaurant-server/sockets/socket.js` — room membership and emit helpers
- `restaurant-server/services/inventoryService.js` — deduction/reversal transaction
- `print-service/src/queue.js` — the duplicate-protection/retry contract

Each of these encodes a rule that isn't obvious from the surrounding code,
and each has already caused a real bug once when changed without reading
the comments first.
