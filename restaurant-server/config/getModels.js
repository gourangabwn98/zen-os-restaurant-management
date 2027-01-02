// config/getModels.js
// ─────────────────────────────────────────────────────────────────────────────
// Returns Mongoose models bound to a specific restaurant's DB connection.
// Call this in every controller using: const { User, Order, ... } = getModels(req.db)
// ─────────────────────────────────────────────────────────────────────────────

import mongoose from "mongoose";
import { ORDER_STATUSES, ORDER_SOURCES, ORDER_TYPES, BILL_STATUSES } from "../utils/orderStateMachine.js";
import { FOOD_TYPES } from "../utils/foodTypes.js";
import { FOOD_TYPE_LABELS, ADDON_TYPES, SUBCATEGORY_MAX, SIZE_MAX } from "../utils/menuSections.js";
import { ADDONS_MAX, menuAddonRecords } from "../utils/menuAddons.js";
import { COLLECT_METHODS } from "../utils/paymentMode.js";
import {
  STOCK_UNITS, LEDGER_TYPES, WASTAGE_REASONS, AUTO_ORDER_PREFERENCES, CREDIT_PREFERENCES, BILL_NUMBER_SOURCES,
  PURCHASE_PAYMENT_TYPES, PAYMENT_SOURCES, PAYABLE_PARTIES, SETTLE_SOURCES,
} from "../utils/inventoryConstants.js";
import { nextOrderId } from "../utils/orderNumber.js";
import { INGREDIENT_SOURCES } from "../utils/recipeCost.js";
import { CATEGORY_KINDS, SMART_KEYS } from "../utils/menuCategories.js";
import { DUTY_ACTIONS, DUTY_CHANGE_SOURCES, BREAK_REASON_MAX } from "../utils/attendanceStateMachine.js";
import { DINING_AREAS } from "../utils/diningArea.js";
import { getDeliveryModels } from "./deliveryModels.js";

// ── Atomic counters ──────────────────────────────────────────────────────────
// One document per sequence (currently just "orderId"). Incremented with a
// single atomic `$inc` so concurrent order placement can never mint the same
// number twice — see utils/orderNumber.js for the full rationale.
const counterSchema = new mongoose.Schema({
  _id: { type: String },        // sequence name, e.g. "orderId"
  seq: { type: Number, default: 0 },
}, { versionKey: false });

// ── Schema definitions ────────────────────────────────────────────────────────

const userSchema = new mongoose.Schema({
  name:       { type: String, trim: true },
  phone:      { type: String, unique: true, sparse: true, trim: true },
  email:      { type: String, unique: true, sparse: true, lowercase: true },
  password:   { type: String },
  otp:        { type: String },
  otpExpiry:  { type: Date },
  isVerified: { type: Boolean, default: false },
  vegMode:    { type: Boolean, default: false },
  language:   { type: String, default: "English" },
  // ── Admin/staff panel UI preference ──────────────────────────────────────
  // Same shape as vegMode/language: a per-user setting with its own PATCH
  // endpoint (PATCH /api/auth/theme). GLB-05: only light/dark are written now;
  // "system" stays in the enum so older saved values still load (the admin
  // app maps it to light/dark). Purely cosmetic — never gates any behaviour.
  themePreference: { type: String, enum: ["light","dark","system"], default: "dark" },
  isAdmin:    { type: Boolean, default: false },
  // "staff" (EMP-03) = an employee with a custom job (Cashier, Helper …) and
  // no app login — the OTP login and RBAC only ever accept admin/manager/waiter/chef.
  // "manager" = admin-app login limited to some pages (utils/roles.js).
  // "delivery" = a delivery partner (rider): Delivery app login only (utils/roles.js).
  role:       { type: String, enum: ["admin","manager","inventory_manager","waiter","chef","customer","staff","delivery"], default: "customer" },
  // EMP-03 — the custom role name for role "staff" (reused for later hires).
  jobTitle:   { type: String, default: "", trim: true, maxlength: 40 },
  address:    { type: String, default: "" }, // employee address (Employee Management)
  waiterName: { type: String },
  // ── RBAC / staff account lifecycle (Phase 1) ──────────────────────────────
  // Lets an admin deactivate a waiter's access without deleting the account.
  status:     { type: String, enum: ["Active","Inactive"], default: "Active" },
  lastLoginAt:{ type: Date },
  // ── Push notification opt-in (offers broadcast) ───────────────────────────
  // One customer may have several devices/browsers subscribed at once (phone
  // + laptop), so this is an array, not a single token. Populated only via
  // services/notificationService.js — never written directly by a
  // controller — so subscribe/unsubscribe always stays in sync with the
  // matching Firebase Cloud Messaging topic subscription.
  pushTokens: { type: [String], default: [] },
  // Customer's notification-history "read up to" marker: broadcasts newer
  // than this count as unread (GET /api/notifications).
  notificationsSeenAt: { type: Date, default: null },
  // ── Staff HR record (Employees page → Pay / Documents) ────────────────────
  // Only ever written through employeeService.updateEmployee's whitelist.
  // ID proof keeps the type + last 4 digits only — never the full number.
  hr: {
    type: new mongoose.Schema({
      salary:         { type: Number, default: 0, min: 0 },   // ₹ per month
      otRate:         { type: Number, default: 0, min: 0 },   // ₹ per overtime hour
      shiftHours:     { type: Number, default: 8, min: 1, max: 16 }, // daily hours before overtime
      joinedAt:       { type: Date, default: null },
      idProofType:    { type: String, default: "" },
      idProofLast4:   { type: String, default: "" },
      emergencyName:  { type: String, default: "" },
      emergencyPhone: { type: String, default: "" },
      photo:          { type: String, default: "" },
      payoutUpi:      { type: String, default: "" },
      payoutBank:     { type: String, default: "" },
    }, { _id: false }),
    default: () => ({}),
  },
}, { timestamps: true });

// Small reusable "who did this" subdocument — used for audit fields on Order.
const actorSchema = new mongoose.Schema({
  id:   { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  // Broader than ORDER_SOURCES (which is specifically "who created the
  // order") — CHEF is a legitimate actor (e.g. preparedBy/readyBy) even
  // though a chef can never be an order's source.
  // DELIVERY = a rider (OTP-verified hand-over → deliveredBy).
  role: { type: String, enum: [...ORDER_SOURCES, "CHEF", "GUEST", "DELIVERY"], default: null },
  name: { type: String, default: "" },
}, { _id: false });

const restaurantProfileSchema = new mongoose.Schema({
  restaurantName:    { type: String, required: true, trim: true },
  phone:             { type: String, default: "" },
  email:             { type: String, default: "" },
  contactPerson:     { type: String, default: "" },
  gstRate:           { type: Number, default: 0 },
  serviceCharge:     { type: Number, default: 0 },
  // KH-11 — AC Room service charge, ₹ per guest seated. Snapshotted onto an
  // order at its first bill print (Order.acServiceRate), so changing it only
  // affects future bills. Admin → Profile → Pricing.
  acServiceChargePerGuest: { type: Number, default: 20, min: 0, max: 10000 },
  packingCharge:     { type: Number, default: 0 },
  logo:              { type: String, default: "" },
  banners:           [{ imageUrl: String, link: String, active: { type: Boolean, default: true } }],
  printerIps:        [{ ip: String, name: { type: String, default: "Printer 1" }, active: { type: Boolean, default: true } }],
  address:           { type: String, default: "" },
  city:              { type: String, default: "" },
  latitude:          { type: Number, default: null },
  longitude:         { type: Number, default: null },
  dineInRange:       { type: Number, default: 200 },
  deliveryRange:     { type: Number, default: 5000 },
  fssaiNumber:       { type: String, default: "" },
  gstNumber:         { type: String, default: "" },
  aboutRestaurant:   { type: String, default: "" },
  openingTime:       { type: String, default: "09:00" },
  closingTime:       { type: String, default: "22:00" },
  avgDeliveryTime:   { type: Number, default: 30 },
  minOrderAmount:    { type: Number, default: 0 },
  freeDeliveryAbove: { type: Number, default: 300 },
  deliveryBaseFee:   { type: Number, default: 40 },
  deliveryFeePerKm:  { type: Number, default: 8 },
  socialInstagram:   { type: String, default: "" },
  socialFacebook:    { type: String, default: "" },
  website:           { type: String, default: "" },
  services: {
    dineIn:   { type: Boolean, default: true },
    takeAway: { type: Boolean, default: true },
    delivery: { type: Boolean, default: false },
  },
  notificationSound: { type: Boolean, default: true },
  // ── UPI payment (Phase 3) ─────────────────────────────────────────────────
  // Direct UPI intent/deep-link only — no payment gateway. Left empty until
  // an admin configures it; the customer app hides the "Pay via UPI" option
  // when this is blank and offers Cash-at-restaurant instead.
  upiId:             { type: String, default: "" },       // e.g. "restaurant@okhdfcbank"
  upiPayeeName:      { type: String, default: "" },        // shown in the UPI app; falls back to restaurantName
  // Static payment QR image (Cloudinary URL) uploaded by the admin, shown on
  // the staff bill so a customer can scan-and-pay. Like the UPI deep link, a
  // scan is never proof of payment — staff still mark the order paid.
  paymentQr:         { type: String, default: "" },
  // How customers may pay: CASH | ONLINE (pay before the order reaches staff)
  // | BOTH (customer picks). See utils/paymentMode.js.
  paymentMode:       { type: String, enum: ["CASH", "ONLINE", "BOTH"], default: "CASH" },
  // Minutes a Placed (CONFIRMED) order stays editable before it moves to
  // PREPARING by itself and its KOT prints. 0 = straight to preparing.
  // See orderService.sendToKitchenTx / autoSendDueOrders.
  editWindowMinutes: { type: Number, default: 3, min: 0, max: 15 },
  // IANA timezone used to evaluate menu schedules (utils/menuSchedule.js).
  // An invalid value falls back to Asia/Kolkata at read time.
  timezone:          { type: String, default: "Asia/Kolkata" },
  // When the business day ends ("HH:MM", restaurant time). "Sold out today"
  // menu items switch back on at this time (services/menuItemService.js).
  businessDayEndsAt: { type: String, default: "03:00" },
  // Staff rules (Employees → Pay / Leave). Admin-editable, never env vars.
  // Home delivery (services/deliveryService.js, utils/delivery.js
  // deliverySettings — read through that helper, which fills defaults and
  // clamps). The delivery radius is `deliveryRange` above (metres).
  delivery: {
    defaultCapacity:        { type: Number, default: 3 },
    offerTtlSeconds:        { type: Number, default: 45 },
    maxRounds:              { type: Number, default: 5 },
    trackingTtlHours:       { type: Number, default: 2 },
    presenceTimeoutMinutes: { type: Number, default: 10 },
    maxOtpAttempts:         { type: Number, default: 5 },
    // Which payment methods home delivery offers (utils/delivery.js
    // deliveryPaymentOptions). COD is the default; online (PhonePe) only
    // when an admin enables it AND PhonePe is configured.
    payment: {
      codEnabled:    { type: Boolean, default: true },
      onlineEnabled: { type: Boolean, default: false },
      defaultMethod: { type: String, enum: ["COD", "ONLINE"], default: "COD" },
    },
  },
  staffPolicy: {
    // EMP-02 — leaves earned per month; unused ones carry forward (no cap).
    paidLeavePerMonth: { type: Number, default: 4, min: 0, max: 31 },
    salaryDay:         { type: Number, default: 5, min: 1, max: 28 },
  },
}, { timestamps: true });

// ── Scheduled menu visibility (utils/menuSchedule.js) ─────────────────────────
// One daily window per CATEGORY (and per Menu time), in the restaurant's
// timezone. Menu items have no schedule of their own. Customer visibility =
// item.isAvailable AND its category's schedule allows now.
// Only ever written through PATCH /api/menu/schedule or a Menu time (both
// validated by utils/menuSchedule.js validateSchedule).
const menuScheduleSchema = new mongoose.Schema({
  enabled:   { type: Boolean, default: false },
  startTime: { type: String, default: "" },   // "HH:MM" 24h, inclusive ("" + "" = all day)
  endTime:   { type: String, default: "" },   // "HH:MM" 24h, exclusive; < start ⇒ crosses midnight
  days:      { type: [Number], default: [] }, // 0 = Sunday … 6; empty = every day
  startDate: { type: String, default: "" },   // "YYYY-MM-DD" inclusive; "" = open
  endDate:   { type: String, default: "" },   // "YYYY-MM-DD" inclusive; "" = open
}, { _id: false });

// ── Menu times (Admin → Menu items) ───────────────────────────────────────────
// A named window ("Breakfast", "Weekend fish special") that categories sit in.
// Assigning a category copies the window onto category.schedule, so the
// customer/order enforcement path (menuScheduleService) never reads this
// collection. services/menuTimeService.js keeps the copies in sync.
const menuTimeSchema = new mongoose.Schema({
  name:      { type: String, required: true, trim: true, maxlength: 30 },
  schedule:  { type: menuScheduleSchema, required: true },
  color:     { type: String, default: "violet" },  // a theme swatch key, not CSS
  sortOrder: { type: Number, default: 0 },
}, { timestamps: true });

const categorySchema = new mongoose.Schema({
  name:     { type: String, required: true, unique: true, trim: true },
  nameBn:   { type: String, default: "", trim: true, maxlength: 120 }, // optional Bengali name — display only
  image:    { type: String, default: "" },
  schedule: { type: menuScheduleSchema, default: () => ({}) },
  // The Menu time this category sits in (null = its own window, or all day).
  menuTime: { type: mongoose.Schema.Types.ObjectId, ref: "MenuTime", default: null },
  sortOrder: { type: Number, default: 0 }, // admin drag order; customer menu follows it
  // MNU-03/04/05/07 — a SMART category's members are computed (item flags or
  // real sales/ratings), never assigned; services/smartCategoryService.js
  // creates one per key and keeps its name fixed. MANUAL = ordinary category.
  kind:     { type: String, enum: CATEGORY_KINDS, default: "MANUAL" },
  smartKey: { type: String, enum: SMART_KEYS, default: undefined },
  // MNU-06 — a line icon from the shared category icon set (admin picks);
  // shown when the category has no photo. "" = derived from the name.
  icon:     { type: String, default: "" },
  // KH-05 — items of this category show a red "<name> not shareable" note
  // (menu / order screens). Admin switch; off by default, so nothing changes
  // until it is turned on (e.g. for Thali). Display only — never affects price.
  notShareable: { type: Boolean, default: false },
  // Ordering availability is independent from schedule visibility. OFF
  // categories remain visible, but their items cannot be newly ordered.
  orderingEnabled: { type: Boolean, default: true },
}, { timestamps: true });
categorySchema.index({ smartKey: 1 }, { unique: true, partialFilterExpression: { smartKey: { $type: "string" } } });

const chefSchema = new mongoose.Schema({
  name:      { type: String, required: true, trim: true },
  phone:     { type: String, required: true, unique: true },
  status:    { type: String, enum: ["Active","Inactive"], default: "Active" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },
}, { timestamps: true });

const menuItemSchema = new mongoose.Schema({
  name:          { type: String, required: true, trim: true },
  nameBn:        { type: String, default: "", trim: true, maxlength: 120 }, // optional Bengali name (admin app bn mode)
  price:         { type: Number, required: true },
  originalPrice: { type: Number },
  description:   { type: String },
  // The section (utils/menuSections.js MENU_SECTIONS). The old extra
  // `categories` list is gone — scripts/importMenu.js unsets it.
  category:      { type: String, required: true },
  // Filter chip inside a section ("Eggs", "Paneer", "Katla"). Free text; the
  // list a section offers is derived from its items (menuStructureService).
  subcategory:   { type: String, default: "", trim: true, maxlength: SUBCATEGORY_MAX },
  // Stable menu code from the menu file ("BF-005"); the import upserts by it.
  itemId:        { type: String, trim: true, default: undefined },
  // Portion — "2 pcs", "Half", "Full". Display only ("" = none).
  size:          { type: String, default: "", trim: true, maxlength: SIZE_MAX },
  // Display only (Veg / Egg / Non-veg). `tag` below stays authoritative.
  foodType:      { type: String, enum: [...FOOD_TYPE_LABELS, ""], default: "" },
  // MNU-03/04/05 — flags that put the item in the built-in smart categories.
  isFastAvailable: { type: Boolean, default: false },
  isChefsPick:     { type: Boolean, default: false }, // shown as "Khoai Signature"
  isTodaysSpecial: { type: Boolean, default: false },
  isMostPopular:   { type: Boolean, default: false }, // badge only
  categoryImage: { type: String, default: "" },
  tag:           { type: String, enum: FOOD_TYPES, required: true }, // Veg | Non Veg | Others
  image:         { type: String, default: "" },
  isAvailable:   { type: Boolean, default: true },
  rating:        { type: Number, default: 4.0 },
  // (No per-item time schedule — removed. An item is on the menu whenever it
  // is available; only a CATEGORY's schedule / Menu time can hide it. Older
  // documents may still carry a "schedule" value; nothing reads it.)
  // Diner tags ("Fish", "Spicy", "Bestseller") — display/filter only; the
  // Veg / Non Veg `tag` above stays the authoritative food type.
  tags:          { type: [String], default: [] },
  // "Sold out today": isAvailable is false until this instant, then it is
  // switched back on (services/menuItemService.js restoreSoldOutItems).
  soldOutUntil:  { type: Date, default: null },
  // KH-12 — optional extras with a price ("1 pc chicken" ₹40). Picked per
  // order line by id; priced only server-side (utils/menuAddons.js).
  // At most ADDONS_MAX per item — validated on both menu writes and orders.
  addons: {
    type: [new mongoose.Schema({
      name:  { type: String, required: true, trim: true, maxlength: 60 },
      price: { type: Number, required: true, min: 0 },
      type:  { type: String, enum: ADDON_TYPES, default: undefined },
      isAvailable: { type: Boolean, default: undefined },
    })],
    default: [],
    validate: { validator: (v) => !v || v.length <= ADDONS_MAX, message: `At most ${ADDONS_MAX} add-on per item` },
  },
}, { timestamps: true });
menuItemSchema.pre("init", function (data) {
  if (data.addons?.some((a) => !a._id)) data.addons = menuAddonRecords(data);
});
menuItemSchema.index({ soldOutUntil: 1 }, { partialFilterExpression: { soldOutUntil: { $type: "date" } } });
menuItemSchema.index({ category: 1, subcategory: 1 });
menuItemSchema.index({ itemId: 1 }, { unique: true, sparse: true });

const orderItemSchema = new mongoose.Schema({
  menuItem: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem", required: true },
  name:     { type: String, required: true },
  nameBn:   { type: String, default: "" }, // snapshot of MenuItem.nameBn, like `name`
  price:    { type: Number, required: true },
  qty:      { type: Number, required: true, min: 1 },
  notes:    { type: String, default: "" },
  // KH-12 — chosen add-ons, snapshotted. `price` above already INCLUDES them
  // (basePrice + Σ addons.price × addons.qty), so price × qty stays the line amount
  // everywhere. Old lines / lines without add-ons: [] and null.
  addons:    {
    type: [new mongoose.Schema({
      addonId: { type: mongoose.Schema.Types.ObjectId, required: true },
      name:    { type: String, required: true },
      price:   { type: Number, required: true },
      type:    { type: String, default: undefined }, // MenuItem add-on type, snapshotted
      qty:     { type: Number, min: 1, default: undefined }, // 2 × chicken; absent = 1
    }, { _id: false })],
    default: undefined,
  },
  basePrice: { type: Number, default: undefined },
  // Snapshot of MenuItem.size ("3 pcs") — absent on items without one.
  size:      { type: String, default: undefined },
  // Recipe making cost of ONE of this item, snapshotted when the order goes
  // to the kitchen (inventoryService.deductStockForOrder) — Insights' COGS
  // uses this, so later stock-price or recipe changes never rewrite history.
  // null = no recipe at that time, or an order from before costing existed.
  makingCost: { type: Number, default: null },
});

const statusHistoryEntrySchema = new mongoose.Schema({
  status:    { type: String, enum: ORDER_STATUSES, required: true },
  changedBy: { type: actorSchema, default: () => ({}) },
  changedAt: { type: Date, default: Date.now },
  note:      { type: String, default: "" },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderId:       { type: String, unique: true },
  user:          { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },
  isGuest:       { type: Boolean, default: false },
  items:         [orderItemSchema],
  subtotal:      { type: Number, required: true },
  tax:           { type: Number, required: true },
  serviceCharge: { type: Number, default: 0 },
  // KH-11 — AC Room only: guests × acServiceRate, set when the bill is
  // printed (services/acServiceCharge.js) and already included in `total`.
  // Never changed once the order is PAID or its bill SETTLED.
  guests:          { type: Number, default: null },
  acServiceRate:   { type: Number, default: null },
  acServiceCharge: { type: Number, default: 0 },
  discount:      { type: Number, default: 0 },
  total:         { type: Number, required: true },
  // Snapshot of the coupon the customer applied (services/couponService.js).
  // Re-pricing an edited order re-applies THIS snapshot (utils/pricing.js),
  // so a later admin change to the coupon never alters a placed order;
  // `discount` above is the amount it actually took off.
  coupon: {
    type: new mongoose.Schema({
      code:           { type: String, required: true },
      title:          { type: String, default: "" },
      discountType:   { type: String, enum: ["PERCENT", "FLAT"], required: true },
      discountValue:  { type: Number, required: true },
      maxDiscount:    { type: Number, default: null },
      minOrderAmount: { type: Number, default: 0 },
    }, { _id: false }),
    default: null,
  },
  guestName:     { type: String, default: "" },
  guestPhone:    { type: String, default: "" },
  orderType:     { type: String, enum: ORDER_TYPES, default: "DINE_IN" },
  tableNo:       { type: Number, default: null },
  // Snapshot of the table as people know it ("Indoor-AC 1") at order time —
  // shown on screens, KOT and bill. Old orders: "" → "Table <tableNo>".
  tableName:      { type: String, default: "" },
  tableDisplayNo: { type: Number, default: null },
  // KH-10 — AC Room / Garden for a DINE_IN order (utils/diningArea.js);
  // "" = normal hall, which is what every older order reads as.
  diningArea:    { type: String, enum: ["", ...DINING_AREAS], default: "" },
  // KH-07/KH-13 — "add items" to a running order AFTER its KOT: a follow-up
  // order (own KOT, own stock deduction — one-KOT-per-order stays true),
  // linked to the ORIGINAL order (always the root, never a chain). Billed
  // together with it (combinedBillService group mode). null = normal order.
  parentOrder:   { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  parentOrderNo: { type: String, default: "" }, // root's orderId, for display

  // ── Table / session management (Phase 1) ──────────────────────────────────
  tableSession:  { type: mongoose.Schema.Types.ObjectId, ref: "TableSession", default: null },
  // True only when a valid QR table token was presented at order time.
  // false does NOT block the order (keeps existing customer app working
  // without a token) — it's an audit signal for staff/reporting.
  tableVerified: { type: Boolean, default: false },

  // ── Who created it / central order-source tracking ────────────────────────
  source:        { type: String, enum: ORDER_SOURCES, required: true, default: "CUSTOMER" },
  createdBy:     { type: actorSchema, default: () => ({}) },

  status: {
    type: String,
    enum: ORDER_STATUSES,
    default: "PENDING_CONFIRMATION",
  },
  confirmedBy:   { type: actorSchema, default: null },
  confirmedAt:   { type: Date, default: null },
  // ── Employee activity tracking (Employee Management) ──────────────────────
  // Which SPECIFIC employee performed each stage — not just "a waiter" or
  // "a chef". Populated in services/orderService.js's transitionOrderStatusTx.
  preparedBy:    { type: actorSchema, default: null },
  preparingAt:   { type: Date, default: null },
  readyBy:       { type: actorSchema, default: null },
  readyAt:       { type: Date, default: null },
  deliveredBy:   { type: actorSchema, default: null },
  deliveredAt:   { type: Date, default: null },
  completedBy:   { type: actorSchema, default: null },
  completedAt:   { type: Date, default: null },
  cancelledBy:   { type: actorSchema, default: null },
  cancelledAt:   { type: Date, default: null },
  cancelReason:  { type: String, default: "" },
  statusHistory: { type: [statusHistoryEntrySchema], default: [] },

  paymentStatus:  { type: String, enum: ["PENDING_VERIFICATION","PAID","FAILED"], default: "PENDING_VERIFICATION" },
  paymentMethod:  { type: String, enum: COLLECT_METHODS, default: "Cash" }, // Cash | Online | Both
  // Only when paymentMethod is "Both": how much came in cash and how much
  // online (utils/paymentMode.js parsePaymentSplit — adds up to `total`).
  paymentSplit:   { type: new mongoose.Schema({ cash: Number, online: Number }, { _id: false }), default: null },
  // Who recorded the payment, and when (services/staffReportService.js — staff
  // collections). Set ONLY in the same atomic write that flips paymentStatus
  // to PAID (filter `paymentStatus: {$ne: PAID}`), so a retry or a second
  // person tapping Paid never re-credits it; cleared when an admin undoes a
  // Paid. A verified PhonePe payment sets paidAt with paidBy null (the
  // customer paid the gateway, not an employee). Orders paid before these
  // fields existed have neither — reported as Unattributed, never guessed.
  paidBy:         { type: actorSchema, default: null },
  paidAt:         { type: Date, default: null },

  // ── Bill lifecycle (BIL-02) ───────────────────────────────────────────────
  // Financial state of this order's bill, independent of the operational
  // `status` (Cooking → Ready to Deliver → Eating) and of `paymentStatus`
  // (money received). Written ONLY by services/billingService.js. No default:
  // documents from before this field read through effectiveBillStatus()
  // (utils/orderStateMachine.js) — COMPLETED ⇒ SETTLED, else OPEN.
  billStatus:     { type: String, enum: BILL_STATUSES },
  billSettledAt:  { type: Date, default: null },
  billSettledBy:  { type: actorSchema, default: null },

  // ── Online payment gateway (PhonePe) ─────────────────────────────────────
  // Present only for orders where the customer started an online payment. The
  // gateway result (via a checksum-verified callback OR our own signed status
  // query) is what flips paymentStatus → PAID — see services/paymentService.js.
  // `state` is the gateway attempt's own lifecycle, NOT the order's
  // paymentStatus: a FAILED attempt leaves paymentStatus at
  // PENDING_VERIFICATION so cash / a retry still works.
  payment: {
    provider:              { type: String, enum: ["NONE","PHONEPE"], default: "NONE" },
    merchantTransactionId: { type: String, default: "" },
    phonepeTransactionId:  { type: String, default: "" },
    // AMOUNT_MISMATCH: PhonePe reported success for a different amount than
    // expected — never marks the order PAID; a person must review it.
    state:                 { type: String, enum: ["CREATED","PENDING","SUCCESS","FAILED","AMOUNT_MISMATCH"], default: "CREATED" },
    amount:                { type: Number, default: 0 }, // paise, server-derived from order.total
    lastCheckedAt:         { type: Date, default: null },
    raw:                   { type: mongoose.Schema.Types.Mixed, default: null }, // last gateway code, no PII
    // The attempt (merchantTransactionId) that actually settled this order.
    // Other successful attempts are duplicates — see PaymentAttempt / paymentRecon.
    paidAttemptId:         { type: String, default: "" },
  },
  // Money-vs-order reconciliation (services/paymentService.js flagRecon). Set only
  // by VERIFIED gateway results; never by a client. An order carrying a reason is
  // never fulfilled by it: CANCELLED stays CANCELLED, nothing reaches the kitchen.
  //   LATE_PAYMENT      verified payment arrived for a CANCELLED order
  //   DUPLICATE_PAYMENT a second successful attempt (or gateway paid an already-PAID order)
  //   AMOUNT_MISMATCH   PhonePe took a different amount than the bill
  paymentRecon: {
    reason:     { type: String, enum: ["", "LATE_PAYMENT", "DUPLICATE_PAYMENT", "AMOUNT_MISMATCH"], default: "" },
    status:     { type: String, enum: ["", "OPEN", "REFUND_REQUESTED", "REFUNDED", "RESOLVED"], default: "" },
    flaggedAt:  { type: Date, default: null },
    attemptIds: { type: [String], default: [] },
    resolvedAt: { type: Date, default: null },
    resolvedBy: actorSchema,
    note:       { type: String, default: "" },
  },

  rating:         { type: Number, min: 1, max: 5 },
  cancelDeadline: { type: Date },
  // Pay-first orders (status AWAITING_PAYMENT) are cancelled if still unpaid
  // after this — see orderService.expireUnpaidOrders.
  paymentDeadline: { type: Date, default: null },
  // Edit window of a Placed (CONFIRMED) order: it moves to PREPARING (KOT
  // prints) automatically at this time.
  autoPrepareAt:  { type: Date, default: null },
  // Why an automatic send to the kitchen failed (e.g. out of stock) — the
  // order then waits for staff instead of retrying forever.
  sendError:      { type: String, default: "" },
  // Bumped on every edit; edits must name the revision they started from
  // (optimistic concurrency — two people editing can't overwrite each other).
  revision:       { type: Number, default: 0 },
  notes:          { type: String, default: "" },
  waiterName:     { type: String, default: "" }, // legacy display field, kept for existing UI
  // Optional — staff-only (see services/orderService.js: never trusted from
  // a customer/guest request). Flows into the order's KOTJob so the Kitchen
  // Display can play a distinct alert tone for it.
  priority:       { type: String, enum: ["NORMAL","URGENT"], default: "NORMAL" },
  waiterId:       { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

  // ── Home delivery (orderType ONLINE, customer checkout) ────────────────────
  // Validated server-side (utils/delivery.js parseDeliveryCheckout) — inside
  // RestaurantProfile.deliveryRange. null on every non-delivery order. The
  // delivery itself lives in DeliveryJob (config/deliveryModels.js).
  deliveryAddress: {
    type: new mongoose.Schema({
      address:        { type: String, required: true },
      landmark:       { type: String, default: "" },
      latitude:       { type: Number, required: true },
      longitude:      { type: Number, required: true },
      contactName:    { type: String, default: "" },
      contactPhone:   { type: String, required: true },
      distanceMeters: { type: Number, default: null },
    }, { _id: false }),
    default: null,
  },

  // ── Idempotency (Phase 1) ──────────────────────────────────────────────────
  // Client (customer/waiter/admin UI) generates one key per "place order"
  // attempt (e.g. a uuid held in component state) and resends the same key
  // on retry/double-click. A unique partial index guarantees only the first
  // request actually creates a document; subsequent ones return the same order.
  //
  // IMPORTANT: no `default` here. It used to be `default: null`, which meant
  // every keyless order persisted `idempotencyKey: null` — and a partial/
  // sparse unique index still indexes an explicit `null`, so the *second*
  // keyless order ever placed collided on this index. That collision was then
  // mis-handled as "this order already exists" and a stale order was returned
  // as a false success. Leaving the field absent keeps keyless orders out of
  // the index entirely.
  idempotencyKey: { type: String },

  // ── Inventory (Phase 2) ─────────────────────────────────────────────────────
  // Whether recipe-based stock deduction has run for this order. Guarded by
  // an atomic conditional update in inventoryService.deductStockForOrder, so
  // it can only ever flip false→true once, no matter how many times
  // confirmation is retried/raced.
  stockDeducted:  { type: Boolean, default: false },
  stockReversed:  { type: Boolean, default: false },
  // Exact quantities actually deducted, captured at deduction time. Reversal
  // (on cancellation) replays THIS list rather than recomputing from the
  // current recipe, which may have changed since the order was confirmed.
  stockDeductions: {
    type: [{
      inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem" },
      name:          String,
      qty:           Number,
      unit:          String,
    }],
    default: [],
  },
}, { timestamps: true });

// Partial (not sparse) unique index: only orders that actually carry a string
// idempotency key are indexed, so keyless orders can never collide here.
orderSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } }, name: "idempotencyKey_str_unique" },
);
orderSchema.index({ status: 1, createdAt: -1 });
// Newest-first lists and date-range filters (admin Orders "All", Invoices, Insights).
orderSchema.index({ createdAt: -1 });
orderSchema.index({ tableSession: 1 });
// { user: 1, createdAt: -1 } ("my orders") is deliberately NOT declared here:
// Mongoose autoIndex would build it on the first start after a deploy, i.e.
// without a separate decision. It is a MANUAL index — config/manualIndexes.js,
// built by hand (docs/performance-audit/16-index-staging-guide.md).
// Staff performance & collections (services/staffReportService.js) reads one
// date range per activity: taken (confirmedAt), served (deliveredAt),
// completed (completedAt), payment recorded (paidAt).
orderSchema.index({ confirmedAt: -1 });
orderSchema.index({ deliveredAt: -1 });
orderSchema.index({ completedAt: -1 });
orderSchema.index({ paidAt: -1 });
// KH-07 — a running order's follow-ups. Sparse: only follow-ups carry it.
orderSchema.index({ parentOrder: 1 }, { partialFilterExpression: { parentOrder: { $type: "objectId" } } });
// PhonePe callbacks/status polls look an order up by its gateway txn id.
orderSchema.index(
  { "payment.merchantTransactionId": 1 },
  { partialFilterExpression: { "payment.merchantTransactionId": { $type: "string" } } },
);

// Order number: assigned here as a backstop for any `.save()` path, but always
// via the atomic counter (utils/orderNumber.js) — never the old racy
// countDocuments()+1. The single place orders are actually created
// (services/orderService.js placeOrderTx) is the primary caller.
orderSchema.pre("save", async function () {
  if (this.orderId) return;
  this.orderId = await nextOrderId({
    Counter: this.db.model("Counter"),
    Order: this.constructor,
  });
});

const tableSchema = new mongoose.Schema({
  tableNo: { type: Number, required: true, unique: true },
  seats:   { type: Number, required: true, default: 4 },
  status:  { type: String, enum: ["Active","Inactive"], default: "Active" },
  label:   { type: String },
  notes:   { type: String },
  // Table area — "" (Indoor) | AC_ROOM | GARDEN (utils/diningArea.js). Set by
  // the admin; a dine-in order on this table takes its area from here.
  // Older tables have no value = Indoor.
  diningArea: { type: String, enum: ["", ...DINING_AREAS], default: "" },
  // Number within the area ("Indoor-AC 1" → 1). Unique per area, checked in
  // controllers/tableController.js. null on older tables = their tableNo.
  // tableNo above stays the unique internal key orders / sessions / QR use.
  displayNo: { type: Number, default: null },
  qrUrl:   { type: String },
  qrCode:  { type: String },
  // ── Occupancy (Phase 4) ────────────────────────────────────────────────────
  // Distinct from `status` above (which means "this table exists/usable").
  // Driven entirely by TableSession open/close — never set directly by a
  // client — so it can't drift from what orders actually exist.
  occupancyStatus: { type: String, enum: ["AVAILABLE","OCCUPIED"], default: "AVAILABLE" },
  // ── QR table identification (Phase 1) ─────────────────────────────────────
  // Random secret embedded in the table's QR code (as `&t=`). Lets the
  // backend tell "a real QR scan at this table" apart from "someone guessed
  // a table number" for unauthenticated guest orders. Optional/soft for now
  // — see tableVerified above — so the current customer app (which doesn't
  // send it yet) keeps working unchanged.
  qrToken: { type: String, default: "" },
}, { timestamps: true });

const tableSessionSchema = new mongoose.Schema({
  table:     { type: mongoose.Schema.Types.ObjectId, ref: "Table", default: null },
  tableNo:   { type: Number, required: true },
  status:    { type: String, enum: ["OPEN","CLOSED"], default: "OPEN" },
  openedAt:  { type: Date, default: Date.now },
  closedAt:  { type: Date, default: null },
  openedBy:  { type: actorSchema, default: () => ({}) },
  closedBy:  { type: actorSchema, default: null },
  orders:    [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }],
}, { timestamps: true });

// Only one OPEN session per table at a time — prevents two concurrent
// "seatings" being tracked against the same table.
tableSessionSchema.index(
  { tableNo: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "OPEN" } }
);

const kotJobSchema = new mongoose.Schema({
  // unique → this is the idempotency guard: only one KOT job can ever exist
  // per order, even under a race between two simultaneous confirm requests.
  order:      { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
  orderId:    { type: String },
  tableNo:    { type: Number, default: null },
  orderType:  { type: String, enum: ORDER_TYPES },
  items:      [{ name: String, nameBn: String, qty: Number, notes: String, addons: { type: [String], default: undefined } }], // addons: KH-12 names
  // The order's own note ("less spicy", "birthday table") — printed on the
  // ticket under the items. Used to be dropped: only item notes reached paper.
  notes:      { type: String, default: "" },
  // KH-08 — customer's name, printed on the paper KOT only. Sent to the
  // printers room / print queue; stripped before anything reaches the
  // kitchen room (kotService.kitchenSafeKot). "" = no name → line left out.
  customerName: { type: String, default: "" },
  customerPhone: { type: String, default: "" }, // same rule: paper KOT only, never the kitchen room
  diningArea:   { type: String, default: "" }, // KH-10 — "Indoor-AC"/"Garden"/"Gazebo" on the KOT
  tableName:      { type: String, default: "" },  // "Indoor-AC 1" (Kitchen app)
  tableDisplayNo: { type: Number, default: null }, // printed as "Table : 1"
  // Optional — lets a staff-placed order flag its KOT as urgent, so the
  // Kitchen Display can play a distinct, stronger alert tone for it.
  // Never settable by a customer/guest (see services/orderService.js).
  priority:   { type: String, enum: ["NORMAL","URGENT"], default: "NORMAL" },
  // ── Print lifecycle (Phase 5) ─────────────────────────────────────────────
  status:      { type: String, enum: ["PENDING","PRINTING","PRINTED","FAILED","SKIPPED"], default: "PENDING" }, // SKIPPED: stale, dropped by an admin — never printed
  printerId:   { type: mongoose.Schema.Types.ObjectId, ref: "PrinterDevice", default: null },
  attempts:    { type: Number, default: 0 },
  lastError:   { type: String, default: "" },
  printedAt:   { type: Date, default: null },
  createdBy:  { type: actorSchema, default: () => ({}) },
}, { timestamps: true });

// ── KOT change slips ─────────────────────────────────────────────────────────
// An admin/manager edited an order the kitchen already has (PREPARING/READY —
// orderService.modifySentOrderTx). The order's own KOTJob stays one-per-order;
// each change gets its own slip here listing ONLY what changed ("1 Biryani",
// "1 CANCEL - Tea"). Unique per (order, revision) — the order revision the
// edit produced — so a retried request can never print the same change twice.
// Printed through the same print queue as a KOT (jobType "KOT", same fields),
// so the on-prem print-service needs no new job type.
const kotChangeJobSchema = new mongoose.Schema({
  order:      { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
  revision:   { type: Number, required: true },
  orderId:    { type: String },
  tableNo:    { type: Number, default: null },
  orderType:  { type: String, enum: ORDER_TYPES },
  items:      [{ name: String, nameBn: String, qty: Number, notes: String, addons: { type: [String], default: undefined } }],
  notes:      { type: String, default: "" },
  diningArea:     { type: String, default: "" },
  tableName:      { type: String, default: "" },
  tableDisplayNo: { type: Number, default: null },
  customerName:   { type: String, default: "" }, // paper slip only, like KOTJob — never the kitchen room
  customerPhone:  { type: String, default: "" },
  status:      { type: String, enum: ["PENDING","PRINTING","PRINTED","FAILED","SKIPPED"], default: "PENDING" },
  printerId:   { type: mongoose.Schema.Types.ObjectId, ref: "PrinterDevice", default: null },
  attempts:    { type: Number, default: 0 },
  lastError:   { type: String, default: "" },
  printedAt:   { type: Date, default: null },
  createdBy:  { type: actorSchema, default: () => ({}) },
}, { timestamps: true });
kotChangeJobSchema.index({ order: 1, revision: 1 }, { unique: true });
kotChangeJobSchema.index({ status: 1, createdAt: 1 });

// ── Bill print jobs (Phase 5) ───────────────────────────────────────────────
// Unlike KOTJob, this is deliberately NOT unique-per-order — a bill can be
// legitimately reprinted (e.g. customer wants another copy). Each "print
// bill" action creates its own distinct job; duplicate protection is by
// job _id (never re-print the same job twice), not by order.
const billPrintJobSchema = new mongoose.Schema({
  order:      { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  orderId:    { type: String, default: "" },
  tableNo:    { type: Number, default: null },
  orderType:  { type: String, enum: ORDER_TYPES },
  payload:    { type: mongoose.Schema.Types.Mixed, required: true }, // rendered bill breakdown (items/subtotal/tax/total/etc.)
  status:     { type: String, enum: ["PENDING","PRINTING","PRINTED","FAILED","SKIPPED"], default: "PENDING" }, // SKIPPED: see kotJobSchema
  printerId:  { type: mongoose.Schema.Types.ObjectId, ref: "PrinterDevice", default: null },
  attempts:   { type: Number, default: 0 },
  lastError:  { type: String, default: "" },
  printedAt:  { type: Date, default: null },
  createdBy:  { type: actorSchema, default: () => ({}) },
  // Combined bill (services/combinedBillService.js): ONE job for several
  // orders. `order` stays null; combinedOrders lists them. requestKey is the
  // client's per-click key — unique, so a double click can't make two jobs.
  combinedOrders: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
  combinedKey:    { type: String, default: undefined },
  requestKey:     { type: String, default: undefined },
}, { timestamps: true });
billPrintJobSchema.index({ requestKey: 1 }, { unique: true, sparse: true });
billPrintJobSchema.index({ combinedKey: 1, createdAt: -1 }, { sparse: true });

// ── Printer devices (Phase 5) ───────────────────────────────────────────────
// A registered local print-service credential. The plaintext key is shown
// to the admin exactly once at creation time and never again — only its
// hash is stored, the same pattern as a password.
const printerDeviceSchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true }, // e.g. "Kitchen KOT printer"
  keyHash:     { type: String, required: true, select: false },
  role:        { type: String, enum: ["KOT","BILL","BOTH"], default: "BOTH" },
  connectionType: { type: String, enum: ["LAN","USB"], default: "LAN" },
  // Informational only (for the admin UI) — the print-service's own local
  // config is the source of truth for actually talking to the printer.
  lanIp:       { type: String, default: "" },
  lanPort:     { type: Number, default: 9100 },
  usbPrinterName: { type: String, default: "" },
  status:      { type: String, enum: ["Active","Revoked"], default: "Active" },
  lastStatus:  { type: String, enum: ["online","offline","error"], default: "offline" },
  lastSeenAt:  { type: Date, default: null },
  lastError:   { type: String, default: "" },
}, { timestamps: true });

// ── Inventory (Phase 2) ────────────────────────────────────────────────────

const supplierSchema = new mongoose.Schema({
  name:       { type: String, required: true, trim: true },
  phone:      { type: String, default: "" },
  email:      { type: String, default: "" },
  address:    { type: String, default: "" },
  gstNumber:  { type: String, default: "" },
  notes:      { type: String, default: "" },
  status:     { type: String, enum: ["Active","Inactive"], default: "Active" },
  // INV-12 — what this supplier provides: stock items, or names not stocked yet.
  suppliedItems: {
    type: [new mongoose.Schema({
      inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", default: null },
      name:          { type: String, trim: true, default: "" },
    }, { _id: false })],
    default: [],
  },
  // INV-13 — how re-orders to this supplier should go.
  autoOrderPreference: { type: String, enum: AUTO_ORDER_PREFERENCES, default: "ASK_FIRST" },
  // INV-14 — their payment terms; Record Purchase defaults Paid/Credit from it.
  creditPreference: { type: String, enum: CREDIT_PREFERENCES, default: "UPFRONT" },
  creditTerms:      { type: String, default: "", trim: true, maxlength: 200 },
}, { timestamps: true });

const inventoryItemSchema = new mongoose.Schema({
  name:           { type: String, required: true, trim: true },
  nameBn:         { type: String, default: "", trim: true, maxlength: 120 }, // optional Bengali name — display only
  unit:           { type: String, enum: STOCK_UNITS, required: true },
  category:       { type: String, default: "" },
  currentStock:   { type: Number, default: 0, min: 0 },
  reorderLevel:   { type: Number, default: 0 },   // at/below → "LOW"
  criticalLevel:  { type: Number, default: 0 },   // at/below → "CRITICAL"
  costPrice:      { type: Number, default: 0 },   // per unit, most-recent-purchase-wins
  supplier:       { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", default: null },
  isBatchTracked: { type: Boolean, default: false }, // optional batch/expiry tracking
  status:         { type: String, enum: ["Active","Inactive"], default: "Active" },
  notes:          { type: String, default: "" },
}, { timestamps: true });

inventoryItemSchema.index({ name: 1 }, { unique: true });

// Only populated for items with isBatchTracked = true. Purchases create a
// batch; deduction/wastage best-effort consume the oldest non-expired batch
// first (FIFO) so expiry alerts stay meaningful. currentStock on the parent
// InventoryItem remains the single authoritative "how much do we have" figure
// — batches exist for expiry-date granularity, not as a second source of truth.
const inventoryBatchSchema = new mongoose.Schema({
  inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", required: true },
  batchNo:       { type: String, default: "" },
  quantity:      { type: Number, required: true, min: 0 }, // remaining in this batch
  costPrice:     { type: Number, default: 0 },
  expiryDate:    { type: Date, default: null },
  purchase:      { type: mongoose.Schema.Types.ObjectId, ref: "StockPurchase", default: null },
  receivedAt:    { type: Date, default: Date.now },
}, { timestamps: true });

inventoryBatchSchema.index({ inventoryItem: 1, expiryDate: 1 });

// One recipe per menu item. Quantities are per ONE unit of the menu item, in
// any unit convertible to the stock item's unit (utils/units.js: 100 ml of
// Milk stocked in l deducts 0.1 l) — scaled by the ordered qty when the
// order goes to the kitchen. CUSTOM ingredients aren't stocked: they only
// add their entered price to the making cost and are never deducted.
// unitCost/cost are a snapshot taken at save (utils/recipeCost.js); reads
// also return the live cost at today's stock prices.
const recipeIngredientSchema = new mongoose.Schema({
  sourceType:    { type: String, enum: INGREDIENT_SOURCES, default: "STOCK" },
  inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", default: null }, // STOCK only
  name:          { type: String, default: "", trim: true },
  quantity:      { type: Number, required: true, min: 0 },
  unit:          { type: String, enum: STOCK_UNITS, required: true },
  unitCost:      { type: Number, default: null }, // ₹ per `unit` at save time
  cost:          { type: Number, default: null }, // ₹ for `quantity` (CUSTOM: the entered price)
}, { _id: false });

const recipeSchema = new mongoose.Schema({
  menuItem:    { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem", required: true, unique: true },
  ingredients: { type: [recipeIngredientSchema], default: [] },
  status:      { type: String, enum: ["Active","Inactive"], default: "Active" },
  totalCost:      { type: Number, default: null },  // making cost snapshot at save
  costIncomplete: { type: Boolean, default: false }, // some ingredient had no usable cost
  costedAt:       { type: Date, default: null },
}, { timestamps: true });

const stockPurchaseItemSchema = new mongoose.Schema({
  // INV-04: a line typed in by hand still ends up linked to a stock item (an
  // existing one with that name, or one created from it) — older purchases
  // always had it. `name`/`unit` are the snapshot shown on the purchase.
  inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", default: null },
  name:          { type: String, default: "", trim: true },
  unit:          { type: String, default: "" },
  manual:        { type: Boolean, default: false },
  quantity:      { type: Number, required: true, min: 0.0001 },
  costPrice:     { type: Number, required: true, min: 0 },   // rate per unit
  amount:        { type: Number, default: null },             // quantity × rate
  batchNo:       { type: String, default: "" },
  expiryDate:    { type: Date, default: null },
}, { _id: false });

const stockPurchaseSchema = new mongoose.Schema({
  supplier:       { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", default: null },
  items:          { type: [stockPurchaseItemSchema], default: [] },
  totalCost:      { type: Number, required: true, min: 0 },
  // INV-02 — the SUPPLIER's own bill number is the stored value; where it
  // came from is kept so a system-made fallback is always visibly marked.
  invoiceNumber:  { type: String, default: "" },
  billNumberSource: { type: String, enum: BILL_NUMBER_SOURCES, default: undefined },
  purchaseDate:   { type: Date, default: Date.now },
  // INV-03 — as written on the bill (restaurant time), both required for new
  // purchases; purchaseDate is the same moment as a Date.
  billDate:       { type: String, default: "" },   // "YYYY-MM-DD"
  billTime:       { type: String, default: "" },   // "HH:MM" 24h
  billPhoto:      { type: String, default: "" },   // INV-05 — Cloudinary URL
  notes:          { type: String, default: "" },
  // INV-06/07 — Paid or Credit, and for Paid where the money came from.
  // Unset on purchases recorded before this existed ("not recorded").
  paymentType:    { type: String, enum: PURCHASE_PAYMENT_TYPES, default: undefined },
  paymentSource:  { type: String, enum: PAYMENT_SOURCES, default: undefined },
  // What the business still owes for this purchase: the supplier (Credit) or
  // the owner (paid from Owner's Pocket — a loan, never a drawer outflow).
  payable: {
    type: new mongoose.Schema({
      to:            { type: String, enum: PAYABLE_PARTIES, required: true },
      amount:        { type: Number, required: true, min: 0 },
      settledAt:     { type: Date, default: null },
      settledSource: { type: String, enum: SETTLE_SOURCES, default: null },
      settledBy:     { type: actorSchema, default: null },
    }, { _id: false }),
    default: null,
  },
  createdBy:      { type: actorSchema, default: () => ({}) },
}, { timestamps: true });
stockPurchaseSchema.index({ "payable.to": 1, "payable.settledAt": 1 });
stockPurchaseSchema.index({ purchaseDate: -1 });

// The single, append-only, unified audit trail for every stock movement of
// every kind — this IS the "Stock Movements" view. Never edited, only
// inserted. `balanceAfter` is a point-in-time snapshot so the ledger reads
// correctly even if later entries are added out of order.
const stockLedgerSchema = new mongoose.Schema({
  inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", required: true },
  type:          { type: String, enum: LEDGER_TYPES, required: true },
  quantity:      { type: Number, required: true }, // signed: +in / -out
  balanceAfter:  { type: Number, required: true },
  relatedOrder:    { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  relatedPurchase: { type: mongoose.Schema.Types.ObjectId, ref: "StockPurchase", default: null },
  relatedWastage:  { type: mongoose.Schema.Types.ObjectId, ref: "WastageLog", default: null },
  reason:        { type: String, default: "" },
  createdBy:     { type: actorSchema, default: () => ({}) },
}, { timestamps: true });

stockLedgerSchema.index({ inventoryItem: 1, createdAt: -1 });
stockLedgerSchema.index({ type: 1, createdAt: -1 });
stockLedgerSchema.index({ relatedOrder: 1 });

const wastageLogSchema = new mongoose.Schema({
  // INV-08: waste of something that isn't a stock item — `itemName` only.
  inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", default: null },
  itemName:      { type: String, default: "", trim: true },
  quantity:      { type: Number, required: true, min: 0.0001 },
  unit:          { type: String, default: "" },            // INV-09 — as entered (pcs, kg, …)
  reason:        { type: String, enum: WASTAGE_REASONS, default: "Other" },
  reasonText:    { type: String, default: "", trim: true, maxlength: 200 }, // INV-10 — "Others"
  costImpact:    { type: Number, default: 0 }, // qty * item.costPrice at time of wastage
  notes:         { type: String, default: "" },
  recordedBy:    { type: actorSchema, default: () => ({}) },
  wastageDate:   { type: Date, default: Date.now },
}, { timestamps: true });

const invoiceSchema = new mongoose.Schema({
  orders:        [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }],
  orderId:       String,
  user:          { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  isGuest:       { type: Boolean, default: false },
  orderType:     { type: String, default: "Dining" },
  subtotal:      { type: Number, required: true },
  tax:           { type: Number, required: true },
  serviceCharge: { type: Number, default: 0 },
  total:         { type: Number, required: true },
  items:         [{ name: String, price: Number, qty: Number }],
  tableNo:       { type: Number, default: null },
  status: {
    type: String,
    enum: ["pending","completed","paid","cancelled","refunded"],
    default: "pending",
  },
  paymentStatus:  { type: String, enum: ["PENDING_VERIFICATION","PAID","FAILED"], default: "PENDING_VERIFICATION" },
  paymentMethod:  { type: String, enum: ["Cash","Online"], default: "Cash" },
  generatedAt:    { type: Date, default: Date.now },
  notes:          { type: String, default: "" },
}, { timestamps: true });

// ── Table waitlist / walk-in queue (Phase 6) ────────────────────────────────
// A walk-in party who can't be seated immediately because every table that
// fits them is occupied. Entries stay WAITING (or NOTIFIED, once staff has
// flagged a suggested table for them) until a staff member explicitly seats
// or cancels them — seating is never automatic, see waitlistService.js.
const waitlistEntrySchema = new mongoose.Schema({
  guestName:   { type: String, required: true, trim: true },
  guestPhone:  { type: String, default: "" },
  partySize:   { type: Number, required: true, min: 1 },
  notes:       { type: String, default: "" },
  status:      { type: String, enum: ["WAITING","NOTIFIED","SEATED","CANCELLED"], default: "WAITING" },
  // Set only once seated — which table actually absorbed this party.
  tableNo:     { type: Number, default: null },
  notifiedAt:  { type: Date, default: null },
  seatedAt:    { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  createdBy:   { type: actorSchema, default: () => ({}) },
}, { timestamps: true });

waitlistEntrySchema.index({ status: 1, createdAt: 1 });

// ── Support tickets (Phase 3 — customer Help form) ─────────────────────────
const supportTicketSchema = new mongoose.Schema({
  name:    { type: String, default: "" },
  phone:   { type: String, default: "" },
  email:   { type: String, default: "" },
  subject: { type: String, default: "General" },
  message: { type: String, required: true },
  order:   { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  user:    { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  status:  { type: String, enum: ["OPEN","RESOLVED"], default: "OPEN" },
}, { timestamps: true });

// ── Employee attendance / presence / break tracking ────────────────────────
// One document per continuous duty session for one employee (admin/waiter/
// chef). `status` is the SESSION lifecycle (OPEN while on duty in any form,
// CLOSED once ended) — kept deliberately separate from `presenceStatus`
// (ONLINE/BREAK/OFFLINE, the UI-facing state) so the "one active session per
// employee" invariant below can be expressed as a simple partial unique
// index, exactly like TableSession's "one open session per table" above.
const attendanceBreakSchema = new mongoose.Schema({
  startedAt:       { type: Date, required: true },
  endedAt:         { type: Date, default: null },
  durationSeconds: { type: Number, default: 0 },
}, { _id: false });

const attendanceSessionSchema = new mongoose.Schema({
  employee:     { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  role:         { type: String, enum: ["admin","manager","waiter","chef","staff"], required: true },
  // EMP-01 — a manager set this person's shift state. Such a session isn't
  // closed by the heartbeat sweep (the person may have no app open at all).
  managed:      { type: Boolean, default: false },
  changedBy:    { type: actorSchema, default: null },
  // Denormalized snapshot at session-start time, same convenience pattern as
  // Order.waiterName — lets admin list/history views render without a join.
  employeeName: { type: String, default: "" },
  status:       { type: String, enum: ["OPEN","CLOSED"], default: "OPEN" },
  presenceStatus: { type: String, enum: ["ONLINE","BREAK","OFFLINE"], default: "ONLINE" },
  loginAt:      { type: Date, required: true, default: Date.now },
  logoutAt:     { type: Date, default: null },
  // Updated by the heartbeat socket event (utils/tenantKey.js rooms.staff
  // sockets) roughly every 30s while on duty. Never written on a
  // per-second cadence — see services/attendanceService.js.
  lastSeenAt:   { type: Date, default: Date.now },
  breaks:       { type: [attendanceBreakSchema], default: [] },
  totalBreakSeconds:   { type: Number, default: 0 },
  // Net working time = (logoutAt - loginAt) - totalBreakSeconds, computed
  // once at close time (services/attendanceService.js) and stored — never
  // recomputed live by a client clock.
  totalWorkingSeconds: { type: Number, default: 0 },
  // True when this session was closed by the server's heartbeat-timeout
  // sweep rather than an explicit "End Duty" action — kept for reporting
  // transparency, never hidden from the admin.
  autoClosed:   { type: Boolean, default: false },
}, { timestamps: true });

// Mirrors TableSessionSchema's exact pattern: only one OPEN session per
// employee at a time. "Start Duty" relies on this to detect/resume an
// already-active session instead of creating a duplicate.
attendanceSessionSchema.index(
  { employee: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "OPEN" }, name: "one_open_session_per_employee" }
);
attendanceSessionSchema.index({ employee: 1, loginAt: -1 });
attendanceSessionSchema.index({ role: 1, status: 1 });
attendanceSessionSchema.index({ loginAt: -1 });

// ── Duty history (ON/OFF audit log) ────────────────────────────────────────
// Append-only: one record per real duty transition, written by
// services/attendanceService.js right after the session opens or closes
// (or an admin starts a break). Never written for a disconnect, a closed tab
// or a sleeping screen — those don't change the session. Idempotent by
// construction: the unique {session, action, at} index means each
// transition (ON_DUTY at loginAt, OFF_DUTY at logoutAt, BREAK at that
// break's startedAt) is recorded once however many times a write is retried,
// while one session may still hold several BREAKs.
// Names are snapshots so the log stays readable after a rename.
const dutyHistorySchema = new mongoose.Schema({
  employee:     { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  employeeName: { type: String, default: "" },
  employeeRole: { type: String, enum: ["admin","manager","waiter","chef","staff"], required: true },
  action:       { type: String, enum: DUTY_ACTIONS, required: true },
  source:       { type: String, enum: DUTY_CHANGE_SOURCES, required: true },
  changedBy:    { type: actorSchema, required: true },
  session:      { type: mongoose.Schema.Types.ObjectId, ref: "AttendanceSession", required: true },
  at:           { type: Date, required: true }, // loginAt / logoutAt / the break's startedAt
  reason:       { type: String, default: "", trim: true, maxlength: BREAK_REASON_MAX }, // BREAK only
}, { timestamps: { createdAt: true, updatedAt: false } });
dutyHistorySchema.index({ session: 1, action: 1, at: 1 }, { unique: true, name: "one_record_per_transition" });
dutyHistorySchema.index({ at: -1 });
dutyHistorySchema.index({ employee: 1, at: -1 });
// Audit records are never edited or deleted through the app.
dutyHistorySchema.pre(
  ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne", "findOneAndReplace", "deleteOne", "deleteMany", "findOneAndDelete"],
  function () { throw new Error("Duty history is read-only"); }
);

// ── Staff reviews (services/reviewService.js) ─────────────────────────────
// A customer's rating of a PAID order, split per kind: FOOD goes to the chef
// who cooked it, SERVICE to the waiter who took it (attributed server-side
// from the order's actor fields, never from the client). The unique
// {order, kind} index makes a re-submit a no-op instead of a duplicate.
const staffReviewSchema = new mongoose.Schema({
  order:        { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
  orderNo:      { type: String, default: "" },
  kind:         { type: String, enum: ["FOOD","SERVICE"], required: true },
  employee:     { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  employeeRole: { type: String, default: "" },
  rating:       { type: Number, required: true, min: 1, max: 5 },
  tags:         { type: [String], default: [] },
  comment:      { type: String, default: "", maxlength: 500 },
  customerName: { type: String, default: "" },
  tableNo:      { type: Number, default: null },
  // Low rating or a negative tag → a complaint the owner marks as looked into.
  complaint:    { type: Boolean, default: false },
  lookedInto:   {
    type: new mongoose.Schema({ at: Date, by: actorSchema, note: { type: String, default: "" } }, { _id: false }),
    default: null,
  },
}, { timestamps: true });
staffReviewSchema.index({ order: 1, kind: 1 }, { unique: true });
staffReviewSchema.index({ employee: 1, createdAt: -1 });

// ── Staff leave (services/leaveService.js) ─────────────────────────────────
// PENDING → APPROVED | DECLINED, one atomic conditional update (never
// check-then-save), so two admins deciding at once can't both win.
const staffLeaveSchema = new mongoose.Schema({
  employee:    { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  from:        { type: Date, required: true },
  to:          { type: Date, required: true },
  days:        { type: Number, required: true, min: 1 },
  reason:      { type: String, default: "", maxlength: 300 },
  status:      { type: String, enum: ["PENDING","APPROVED","DECLINED","CANCELLED"], default: "PENDING" },
  paid:        { type: Boolean, default: false },
  source:      { type: String, enum: ["SELF","ADMIN"], default: "SELF" },
  requestedBy: { type: actorSchema, default: null },
  decidedBy:   { type: actorSchema, default: null },
  decidedAt:   { type: Date, default: null },
}, { timestamps: true });
staffLeaveSchema.index({ employee: 1, from: -1 });
staffLeaveSchema.index({ status: 1 });

// ── Staff pay ledger (services/payService.js) ──────────────────────────────
// ADVANCE rows (any number per month) and one SALARY row per person per
// month — enforced by a partial unique index, so "Mark paid" clicked twice
// (or by two admins) records the salary once.
const staffPaySchema = new mongoose.Schema({
  employee:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  month:     { type: String, required: true, match: /^\d{4}-\d{2}$/ },
  type:      { type: String, enum: ["ADVANCE","SALARY"], required: true },
  amount:    { type: Number, required: true, min: 0 },
  method:    { type: String, enum: ["Cash","UPI","Bank"], default: "Cash" },
  note:      { type: String, default: "", maxlength: 200 },
  breakdown: { type: Object, default: null }, // SALARY: snapshot of the calculation
  by:        { type: actorSchema, default: null },
}, { timestamps: true });
staffPaySchema.index({ employee: 1, month: 1, type: 1 }, { unique: true, partialFilterExpression: { type: "SALARY" }, name: "one_salary_per_month" });
staffPaySchema.index({ employee: 1, createdAt: -1 });

// A sent-offer log — one row per admin broadcast (services/notificationService.js).
// recipientCount is a best-effort snapshot of how many customers were
// opted in at send time, not a delivery receipt — FCM topic sends don't
// report per-device delivery back to the sender.
const notificationLogSchema = new mongoose.Schema({
  title:          { type: String, required: true, trim: true },
  body:           { type: String, required: true, trim: true },
  // Optional coupon code shown with the offer (validated/normalized in
  // services/notificationService.js — uppercase A–Z, 0–9, "-" and "_").
  couponCode:     { type: String, default: "", trim: true },
  sentBy:         actorSchema,
  recipientCount: { type: Number, default: 0 },
  // ── Offer timing / scheduled send ────────────────────────────────────────
  // SCHEDULED → SENDING → SENT, or → FAILED / CANCELLED. Every change is an
  // atomic conditional findOneAndUpdate (runDueOffers claims SCHEDULED →
  // SENDING), so a scheduled offer is pushed at most once even with several
  // server instances. Customers only ever see SENT rows.
  status:    { type: String, enum: ["SCHEDULED", "SENDING", "SENT", "FAILED", "CANCELLED"], default: "SENDING" },
  startsAt:  { type: Date, default: null },  // null = send immediately
  expiresAt: { type: Date, default: null },  // null = never expires
  sendingAt: { type: Date, default: null },  // when the current send attempt was claimed
  sentAt:    { type: Date, default: null },
  error:     { type: String, default: "" },  // why a FAILED offer failed (admin-only)
}, { timestamps: true });
notificationLogSchema.index({ status: 1, startsAt: 1 });

// ── Coupons (services/couponService.js) ──────────────────────────────────────
// Admin-created discount codes. A coupon is offered to customers only while
// isActive and startsAt <= now <= endsAt — outside that window it is neither
// listed nor accepted when an order is placed. The discount itself is always
// computed server-side (utils/pricing.js), never taken from the client.
const couponSchema = new mongoose.Schema({
  code:           { type: String, required: true, unique: true, uppercase: true, trim: true },
  title:          { type: String, required: true, trim: true },
  description:    { type: String, default: "", trim: true },
  discountType:   { type: String, enum: ["PERCENT", "FLAT"], required: true },
  discountValue:  { type: Number, required: true },   // % (1–100) or ₹
  maxDiscount:    { type: Number, default: null },    // ₹ cap for PERCENT; null = no cap
  minOrderAmount: { type: Number, default: 0 },       // ₹, on the item subtotal
  startsAt:       { type: Date, required: true },
  endsAt:         { type: Date, required: true },
  isActive:       { type: Boolean, default: true },   // admin pause switch
  // Who may see/use it: ALL, REGISTERED (logged-in customers only) or GUEST
  // (not logged in only). Enforced when listing AND when an order is placed.
  audience:       { type: String, enum: ["ALL", "REGISTERED", "GUEST"], default: "ALL" },
  // The offer push announcing it to registered customers, if the admin chose
  // to send one (NotificationLog — scheduled for startsAt, expires at endsAt).
  announce:       { type: Boolean, default: false },  // admin wants it pushed (kept across pause/resume)
  notification:   { type: mongoose.Schema.Types.ObjectId, ref: "NotificationLog", default: null },
  createdBy:      actorSchema,
}, { timestamps: true });
couponSchema.index({ isActive: 1, startsAt: 1, endsAt: 1 });

// ── Call waiter (customer → the order's waiter) ─────────────────────────────
// services/waiterCallService.js. Attempt 1 rings the waiter who took/accepted
// the order (if on duty) for 3 min; attempt 2 rings every on-duty waiter for
// 2 min; after that the customer is shown the restaurant's phone number.
// `active` is true only while OPEN/ACKNOWLEDGED — the partial unique index on
// { order, active } guarantees at most one live call per order, so a double
// tap or two tabs can never ring twice.
const waiterCallSchema = new mongoose.Schema({
  order:          { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
  orderNumber:    { type: String, default: "" },   // order.orderId, for display
  tableNo:        { type: Number, default: null },
  tableName:      { type: String, default: "" },   // "Indoor-AC 1" — what the waiter sees
  customerName:   { type: String, default: "" },
  attempt:        { type: Number, enum: [1, 2], required: true },
  targets:        [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // waiters rung
  status:         { type: String, enum: ["OPEN", "ACKNOWLEDGED", "RESOLVED", "EXPIRED", "CANCELLED"], default: "OPEN" },
  active:         { type: Boolean, default: true },
  expiresAt:      { type: Date, required: true },
  acknowledgedBy: actorSchema,
  acknowledgedAt: { type: Date, default: null },
  resolvedBy:     actorSchema,
  resolvedAt:     { type: Date, default: null },
}, { timestamps: true });
waiterCallSchema.index({ order: 1, active: 1 }, { unique: true, partialFilterExpression: { active: true } });
waiterCallSchema.index({ targets: 1, active: 1 });

// ── PhonePe payment attempts / refunds (services/paymentService.js) ──────────
// One row per gateway attempt, so a retry never hides an earlier attempt that
// still succeeds. Order.payment mirrors the CURRENT attempt for older code/UI.
const paymentAttemptSchema = new mongoose.Schema({
  order:                 { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, index: true },
  provider:              { type: String, default: "PHONEPE" },
  merchantTransactionId: { type: String, required: true },
  amount:                { type: Number, required: true },           // paise asked for
  state:                 { type: String, enum: ["CREATED", "PENDING", "SUCCESS", "FAILED", "AMOUNT_MISMATCH", "EXPIRED"], default: "CREATED" },
  paidAmount:            { type: Number, default: 0 },               // paise PhonePe reported taking
  phonepeTransactionId:  { type: String, default: "" },
  // What this payment ended up being to the order:
  // PRIMARY settled it · DUPLICATE paid an already-paid order · LATE paid a cancelled one · MISMATCH wrong amount
  role:                  { type: String, enum: ["", "PRIMARY", "DUPLICATE", "LATE", "MISMATCH"], default: "" },
  lastCheckedAt:         { type: Date, default: null },
  nextCheckAt:           { type: Date, default: null },              // reconciliation back-off
  checkCount:            { type: Number, default: 0 },
  checkedBy:             actorSchema,                                // last manual re-check
  raw:                   { type: mongoose.Schema.Types.Mixed, default: null }, // gateway code only, no PII
}, { timestamps: true });
paymentAttemptSchema.index({ merchantTransactionId: 1 }, { unique: true });
paymentAttemptSchema.index({ state: 1, nextCheckAt: 1 });

const paymentRefundSchema = new mongoose.Schema({
  order:            { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, index: true },
  attemptId:        { type: String, required: true },                // the merchantTransactionId refunded
  merchantRefundId: { type: String, required: true },
  amount:           { type: Number, required: true },                // paise (full amount only)
  state:            { type: String, enum: ["REQUESTED", "PENDING", "COMPLETED", "FAILED"], default: "REQUESTED" },
  // One live (REQUESTED/PENDING/COMPLETED) refund per attempt: = attemptId while live, null once FAILED.
  activeKey:        { type: String, default: null },
  source:           { type: String, enum: ["ADMIN", "DASHBOARD"], default: "ADMIN" },
  reason:           { type: String, default: "" },
  requestedBy:      actorSchema,
  lastCheckedAt:    { type: Date, default: null },
  nextCheckAt:      { type: Date, default: null },
  checkCount:       { type: Number, default: 0 },
  raw:              { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true });
paymentRefundSchema.index({ merchantRefundId: 1 }, { unique: true });
paymentRefundSchema.index({ activeKey: 1 }, { unique: true, partialFilterExpression: { activeKey: { $type: "string" } } });

// ── Main function: returns all models bound to a specific DB connection ────────
export function getModels(conn) {
  if (!conn) throw new Error("No DB connection provided to getModels()");
  return {
    User:              conn.models.User              || conn.model("User",              userSchema),
    RestaurantProfile: conn.models.RestaurantProfile || conn.model("RestaurantProfile", restaurantProfileSchema),
    Category:          conn.models.Category          || conn.model("Category",          categorySchema),
    Chef:              conn.models.Chef              || conn.model("Chef",              chefSchema),
    MenuItem:          conn.models.MenuItem          || conn.model("MenuItem",          menuItemSchema),
    MenuTime:          conn.models.MenuTime          || conn.model("MenuTime",          menuTimeSchema),
    Order:             conn.models.Order             || conn.model("Order",             orderSchema),
    PaymentAttempt:    conn.models.PaymentAttempt    || conn.model("PaymentAttempt",    paymentAttemptSchema),
    PaymentRefund:     conn.models.PaymentRefund     || conn.model("PaymentRefund",     paymentRefundSchema),
    Counter:           conn.models.Counter           || conn.model("Counter",           counterSchema),
    Table:             conn.models.Table             || conn.model("Table",             tableSchema),
    TableSession:      conn.models.TableSession      || conn.model("TableSession",      tableSessionSchema),
    KOTJob:            conn.models.KOTJob            || conn.model("KOTJob",            kotJobSchema),
    KOTChangeJob:      conn.models.KOTChangeJob      || conn.model("KOTChangeJob",      kotChangeJobSchema),
    BillPrintJob:      conn.models.BillPrintJob      || conn.model("BillPrintJob",      billPrintJobSchema),
    PrinterDevice:     conn.models.PrinterDevice     || conn.model("PrinterDevice",     printerDeviceSchema),
    Invoice:           conn.models.Invoice           || conn.model("Invoice",           invoiceSchema),
    SupportTicket:     conn.models.SupportTicket     || conn.model("SupportTicket",     supportTicketSchema),
    WaitlistEntry:     conn.models.WaitlistEntry     || conn.model("WaitlistEntry",     waitlistEntrySchema),
    NotificationLog:   conn.models.NotificationLog   || conn.model("NotificationLog",   notificationLogSchema),
    AttendanceSession: conn.models.AttendanceSession || conn.model("AttendanceSession", attendanceSessionSchema),
    DutyHistory:       conn.models.DutyHistory       || conn.model("DutyHistory",       dutyHistorySchema),
    StaffReview:       conn.models.StaffReview       || conn.model("StaffReview",       staffReviewSchema),
    StaffLeave:        conn.models.StaffLeave        || conn.model("StaffLeave",        staffLeaveSchema),
    StaffPay:          conn.models.StaffPay          || conn.model("StaffPay",          staffPaySchema),

    // ── Inventory (Phase 2) ────────────────────────────────────────────────
    Supplier:          conn.models.Supplier          || conn.model("Supplier",          supplierSchema),
    InventoryItem:     conn.models.InventoryItem     || conn.model("InventoryItem",     inventoryItemSchema),
    InventoryBatch:    conn.models.InventoryBatch    || conn.model("InventoryBatch",    inventoryBatchSchema),
    Recipe:            conn.models.Recipe            || conn.model("Recipe",            recipeSchema),
    StockPurchase:      conn.models.StockPurchase     || conn.model("StockPurchase",     stockPurchaseSchema),
    StockLedger:        conn.models.StockLedger       || conn.model("StockLedger",       stockLedgerSchema),
    WastageLog:          conn.models.WastageLog         || conn.model("WastageLog",         wastageLogSchema),
    WaiterCall:          conn.models.WaiterCall         || conn.model("WaiterCall",         waiterCallSchema),
    Coupon:              conn.models.Coupon             || conn.model("Coupon",             couponSchema),

    // ── Home delivery (config/deliveryModels.js) ───────────────────────────
    ...getDeliveryModels(conn),
  };
}
