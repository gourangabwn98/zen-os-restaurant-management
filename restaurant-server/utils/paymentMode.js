// utils/paymentMode.js
// ─────────────────────────────────────────────────────────────────────────────
// How customers may pay — RestaurantProfile.paymentMode (Admin → Profile →
// Payment). Pure logic; the server applies it when a CUSTOMER places an
// order (staff-keyed orders are taken in person and are not restricted).
//
//   CASH   — order directly; pay at the table/counter (the customer app points
//            them at "Call waiter").
//   ONLINE — pay first: the order starts AWAITING_PAYMENT and only reaches
//            staff after a checksum-verified PhonePe success.
//   BOTH   — the customer picks; picking Online is the same pay-first flow.
//
// Pay-first needs the PhonePe gateway. Without it online payment is simply
// UNAVAILABLE — never silently turned into cash: ONLINE → orders refused (503),
// BOTH → cash only. A missing/unknown saved mode means CASH.
// ─────────────────────────────────────────────────────────────────────────────

export const PAYMENT_MODES = ["CASH", "ONLINE", "BOTH"];
export const DEFAULT_PAYMENT_MODE = "CASH";

// Payment method values on Order.paymentMethod (genuinely mixed-case).
// What a customer may choose, and what a staff order is placed with.
export const PAYMENT_METHODS = ["Cash", "Online"];

// Staff collecting a bill may also take part in cash and part online
// ("Both"). The two amounts are stored on Order.paymentSplit and must add up
// to the bill total exactly — checked here, on the server, every time.
export const SPLIT_METHOD = "Both";
export const COLLECT_METHODS = [...PAYMENT_METHODS, SPLIT_METHOD];

const toPaise = (v) => Math.round(Number(v) * 100);

/**
 * Validates a cash + online split against the bill total, or throws 400.
 * Both parts must be more than zero (a "split" with ₹0 on one side is just
 * Cash or Online) and together equal the total to the paisa.
 * @returns {{ cash: number, online: number }} rounded to 2 decimals
 */
export const parsePaymentSplit = (split, total) => {
  const bad = (msg) => Object.assign(new Error(msg), { statusCode: 400 });
  const cash = toPaise(split?.cash), online = toPaise(split?.online);
  if (!Number.isFinite(cash) || !Number.isFinite(online)) throw bad("Enter both the cash and the online amount");
  if (cash <= 0 || online <= 0) throw bad("Cash and online amounts must both be more than ₹0 — otherwise choose Cash or Online");
  const due = toPaise(total);
  if (cash + online !== due) {
    throw bad(`Cash ₹${cash / 100} + Online ₹${online / 100} = ₹${(cash + online) / 100}, but the bill total is ₹${due / 100}`);
  }
  return { cash: cash / 100, online: online / 100 };
};

/** "Cash" | "Online" | "Cash ₹300 + Online ₹212.5" — for bills and messages. */
export const paymentMethodLabel = (order, rupee = "₹") => {
  const m = order?.paymentMethod || "Cash";
  if (m !== SPLIT_METHOD) return m;
  const s = order.paymentSplit || {};
  return `Cash ${rupee}${Number(s.cash) || 0} + Online ${rupee}${Number(s.online) || 0}`;
};

/** Unpaid pay-first orders are cancelled after this long. */
export const PAY_FIRST_WINDOW_MS = 15 * 60 * 1000;

/**
 * The restaurant's configured mode, normalised. Unknown / missing → CASH (the
 * backward-compatible default: online is never switched on silently).
 * ONLINE is NOT rewritten to CASH when PhonePe is off any more — that
 * silently sent online-only restaurants' customers to cash. See paymentOptions.
 */
export const effectivePaymentMode = (mode) => (PAYMENT_MODES.includes(mode) ? mode : DEFAULT_PAYMENT_MODE);

/**
 * What a customer may do right now, from the saved mode + whether the PhonePe
 * gateway is configured. Single source for the profile API, order creation and
 * payment initiation.
 *   methods           — payment methods offered ([] = checkout unavailable)
 *   onlineAvailable   — can a PhonePe payment be started at all
 *   onlineRequested   — the mode wants online but the gateway can't serve it
 *   unavailableReason — human text for the customer when something is off
 */
export const paymentOptions = ({ mode, phonePeEnabled }) => {
  const m = effectivePaymentMode(mode);
  const online = !!phonePeEnabled;
  const methods = m === "CASH" ? ["Cash"] : m === "ONLINE" ? (online ? ["Online"] : []) : (online ? ["Cash", "Online"] : ["Cash"]);
  const onlineRequested = m !== "CASH" && !online;
  const unavailableReason = !onlineRequested ? ""
    : m === "ONLINE" ? "Online payment is temporarily unavailable at this restaurant — please try again later or ask the staff"
    : "Online payment is temporarily unavailable — you can still pay in cash";
  return { mode: m, methods, onlineAvailable: online && m !== "CASH", onlineRequested, unavailableReason };
};

/** Payment methods a customer may choose (see paymentOptions). */
export const allowedPaymentMethods = (mode, phonePeEnabled) => paymentOptions({ mode, phonePeEnabled }).methods;

/** Does this customer order have to be paid before staff see it? */
export const isPayFirst = (paymentMethod, phonePeEnabled) =>
  paymentMethod === "Online" && !!phonePeEnabled;

/**
 * Resolves the payment method for a customer order, or throws:
 *   503 PAYMENT_ONLINE_UNAVAILABLE — the mode needs PhonePe and it isn't configured
 *   400 PAYMENT_METHOD_NOT_ALLOWED — the chosen method isn't allowed by the mode
 * A missing method defaults to the only allowed one (single-option modes) or Cash.
 */
export const resolveCustomerPaymentMethod = ({ requested, mode, phonePeEnabled }) => {
  const opt = paymentOptions({ mode, phonePeEnabled });
  const fail = (msg, statusCode, code) => Object.assign(new Error(msg), { statusCode, code });
  if (!opt.methods.length) throw fail(opt.unavailableReason, 503, "PAYMENT_ONLINE_UNAVAILABLE");
  const method = requested ?? (opt.methods.length === 1 ? opt.methods[0] : "Cash");
  if (!opt.methods.includes(method)) {
    if (method === "Online" && opt.onlineRequested) throw fail(opt.unavailableReason, 503, "PAYMENT_ONLINE_UNAVAILABLE");
    throw fail(
      opt.mode === "ONLINE" ? "This restaurant only accepts online payment — please pay online to place your order"
        : opt.mode === "CASH" ? "Online payment isn't available — please choose cash"
        : `Payment method must be one of: ${opt.methods.join(", ")}`,
      400, "PAYMENT_METHOD_NOT_ALLOWED");
  }
  return method;
};
