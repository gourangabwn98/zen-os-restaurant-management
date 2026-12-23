// services/paymentService.js
// ─────────────────────────────────────────────────────────────────────────────
// PhonePe Payment Gateway (PG) — hosted "PAY_PAGE" checkout, salt-key
// (X-VERIFY) flow.  https://developer.phonepe.com/v4/docs/step
//
// ── How this squares with "the backend is authoritative for payment" ────────
// A customer paying online is redirected to PhonePe's own hosted page. PhonePe
// then tells US the outcome two ways, and ONLY these two ever move an order to
// paymentStatus = PAID:
//   1. a checksum-verified server-to-server callback
//      (POST /api/payments/phonepe/callback)
//   2. our own checksum-signed status query to PhonePe
//      (GET /pg/v1/status/{merchantId}/{merchantTransactionId})
// The customer's browser merely landing back on the return URL is NOT proof of
// payment — same principle as the old UPI deep link. A verified gateway result
// is simply now an accepted proof alongside an explicit admin/waiter action.
//
// Credentials live in the backend .env (PHONEPE_*), NOT RestaurantProfile — the
// salt key is a secret, same category as JWT_SECRET / the Twilio keys. Leave
// PHONEPE_MERCHANT_ID / PHONEPE_SALT_KEY blank to disable the gateway; callers
// fall back to the UPI deep link / cash.
//
// Idempotency: applyPhonePeResult() is a single atomic conditional
// findOneAndUpdate (never check-then-save) — whichever of {callback, customer
// poll, admin re-check} lands first flips the order; the rest are safe no-ops.
// Same pattern as KOTJob (see config/getModels.js).
// ─────────────────────────────────────────────────────────────────────────────

import crypto from "node:crypto";
import axios from "axios";
import { resolvePhonePeEnv, PHONEPE_ENVS } from "../utils/phonePeEnv.js";
import { PAY_FIRST_WINDOW_MS } from "../utils/paymentMode.js";

export const PHONEPE_HOSTS = Object.freeze({
  [PHONEPE_ENVS.SANDBOX]:    "https://api-preprod.phonepe.com/apis/pg-sandbox",
  [PHONEPE_ENVS.PRODUCTION]: "https://api.phonepe.com/apis/hermes",
});

// Standard Checkout V2 (OAuth). Opt-in with PHONEPE_API_VERSION=V2; V1 stays default.
export const PHONEPE_V2_HOSTS = Object.freeze({
  [PHONEPE_ENVS.SANDBOX]:    { auth: "https://api-preprod.phonepe.com/apis/pg-sandbox", api: "https://api-preprod.phonepe.com/apis/pg-sandbox" },
  [PHONEPE_ENVS.PRODUCTION]: { auth: "https://api.phonepe.com/apis/identity-manager",   api: "https://api.phonepe.com/apis/pg" },
});

/** "V1" (default) or "V2". Anything unrecognised is V1 — never silently V2. */
export const phonePeApiVersion = () =>
  String(process.env.PHONEPE_API_VERSION || "").trim().toUpperCase() === "V2" ? "V2" : "V1";

// PHONEPE_ENV goes through utils/phonePeEnv.js ONLY. An unrecognised value (or
// a blank one in production) gives host = null and the gateway counts as NOT
// configured — it is never silently guessed to be the sandbox.
const cfg = () => {
  const resolved = resolvePhonePeEnv(process.env);
  return {
    merchantId: process.env.PHONEPE_MERCHANT_ID || "",
    saltKey:    process.env.PHONEPE_SALT_KEY || "",
    saltIndex:  process.env.PHONEPE_SALT_INDEX || "1",
    env:        resolved.env,
    host:       resolved.valid ? PHONEPE_HOSTS[resolved.env] : null,
    version:       phonePeApiVersion(),
    clientId:      process.env.PHONEPE_CLIENT_ID || "",
    clientSecret:  process.env.PHONEPE_CLIENT_SECRET || "",
    clientVersion: process.env.PHONEPE_CLIENT_VERSION || "1",
    v2:            resolved.valid ? PHONEPE_V2_HOSTS[resolved.env] : null,
  };
};

/** Which PhonePe host requests would go to right now (null = disabled). No secrets. */
export const phonePeTarget = () => { const c = cfg(); return { env: c.env, host: c.host }; };

export const isPhonePeConfigured = () => {
  const c = cfg();
  if (c.version === "V2") return Boolean(c.clientId && c.clientSecret && c.v2);
  return Boolean(c.merchantId && c.saltKey && c.host);
};

/**
 * Why online payment is (not) available — for the Admin → Profile warning.
 * Names missing VARIABLES only; never a value, so it is safe to show an admin.
 * `configured` is exactly isPhonePeConfigured().
 */
export const phonePeConfigStatus = () => {
  const c = cfg();
  const env = resolvePhonePeEnv();
  const problems = [];
  const has = (v) => Boolean(String(v || "").trim());
  const v2CredsPresent = has(process.env.PHONEPE_CLIENT_ID) && has(process.env.PHONEPE_CLIENT_SECRET);
  if (c.version === "V2") {
    if (!has(process.env.PHONEPE_CLIENT_ID)) problems.push("PHONEPE_CLIENT_ID is not set");
    if (!has(process.env.PHONEPE_CLIENT_SECRET)) problems.push("PHONEPE_CLIENT_SECRET is not set");
    if (!has(process.env.PHONEPE_WEBHOOK_USERNAME) || !has(process.env.PHONEPE_WEBHOOK_PASSWORD)) {
      problems.push("PHONEPE_WEBHOOK_USERNAME / PHONEPE_WEBHOOK_PASSWORD are not set — payments can start, but PhonePe's webhook will be rejected (the app can still confirm by polling)");
    }
  } else if (v2CredsPresent) {
    problems.push("PHONEPE_CLIENT_ID / PHONEPE_CLIENT_SECRET are set but PHONEPE_API_VERSION is not V2, so they are ignored");
  } else {
    problems.push("PhonePe is not configured — set PHONEPE_API_VERSION=V2 with PHONEPE_CLIENT_ID and PHONEPE_CLIENT_SECRET in the backend environment");
  }
  if (!env.valid) problems.push(env.reason);
  if (!has(process.env.PUBLIC_API_URL)) problems.push("PUBLIC_API_URL is not set — the server falls back to the request host");
  if (!has(process.env.CLIENT_URL)) problems.push("CLIENT_URL is not set — customers can't be sent back to the app after paying");
  const configured = isPhonePeConfigured();
  // Hard blockers (online stays off) vs. warnings (online works).
  return { configured, version: c.version, env: env.valid ? env.env : null, problems };
};

// PhonePe minimum for a payment / refund: 100 paise (₹1).
export const MIN_PAYMENT_PAISE = 100;
// Order lifetime asked of PhonePe (seconds): the pay-first window, inside PhonePe's 300–3600 limits.
export const V2_EXPIRE_AFTER_S = Math.min(3600, Math.max(300, Math.round(PAY_FIRST_WINDOW_MS / 1000)));

const PENDING = "PENDING";
const SUCCESS = "SUCCESS";
const FAILED  = "FAILED";
// PhonePe reported success, but for a different amount than this attempt was
// created for (or the order's total changed after the attempt started). Never
// marks the order PAID; terminal for this attempt, so a duplicate callback or
// a later poll can't flip it. Needs a person to look at it (refund / re-bill).
export const AMOUNT_MISMATCH = "AMOUNT_MISMATCH";
// Attempt states no gateway result may change any more.
const FINAL_STATES = [SUCCESS, AMOUNT_MISMATCH];
/** True once no gateway result may change this attempt (SUCCESS / AMOUNT_MISMATCH). */
export const isFinalAttemptState = (state) => FINAL_STATES.includes(state);

/** Paise the order is owed right now, from the server-side total. */
export const expectedAmountPaise = (order) => Math.round(Number(order?.total) * 100);

/**
 * Pure: does a gateway-reported SUCCESS amount match what we expect?
 * Fails closed — a missing / non-numeric amount is a mismatch.
 * @returns {{ ok: boolean, reason: string, reported: number|null, expected: number }}
 */
export const checkPaidAmount = ({ order, reportedAmount, reportedCurrency = null }) => {
  const attempt = Number(order?.payment?.amount);
  const total = expectedAmountPaise(order);
  const reported = reportedAmount === null || reportedAmount === undefined || reportedAmount === ""
    ? null : Number(reportedAmount);
  if (reported === null || !Number.isFinite(reported)) {
    return { ok: false, reason: "AMOUNT_MISSING", reported: null, expected: attempt };
  }
  // PhonePe amounts are INR paise. When the response names a currency it must be INR.
  if (reportedCurrency && String(reportedCurrency).toUpperCase() !== "INR") {
    return { ok: false, reason: "CURRENCY_DIFFERS", reported, expected: attempt };
  }
  if (!Number.isFinite(attempt) || attempt <= 0) {
    return { ok: false, reason: "ATTEMPT_AMOUNT_UNKNOWN", reported, expected: attempt };
  }
  if (reported !== attempt) return { ok: false, reason: "AMOUNT_DIFFERS", reported, expected: attempt };
  // The attempt was for the right amount when it started, but the bill has
  // since changed (e.g. staff edited the order) — paying the old amount must
  // not settle the new bill.
  if (attempt !== total) return { ok: false, reason: "ORDER_TOTAL_CHANGED", reported, expected: total };
  return { ok: true, reason: "", reported, expected: attempt };
};

const randTail = (n) => crypto.randomBytes(8).toString("hex").slice(0, n);
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

// X-VERIFY for a request carrying a base64 body: sha256(base64 + path + salt)###index
const signRequest = (base64Body, path) => {
  const { saltKey, saltIndex } = cfg();
  return `${sha256(base64Body + path + saltKey)}###${saltIndex}`;
};

// X-VERIFY for a GET (status) call: sha256(path + salt)###index
const signPath = (path) => {
  const { saltKey, saltIndex } = cfg();
  return `${sha256(path + saltKey)}###${saltIndex}`;
};

// X-VERIFY that PhonePe stamps on its callback: sha256(base64Response + salt)###index
export const verifyCallbackSignature = (base64Response, headerValue) => {
  const { saltKey, saltIndex } = cfg();
  if (!saltKey) return false;
  const expected = `${sha256(String(base64Response ?? "") + saltKey)}###${saltIndex}`;
  const a = Buffer.from(expected);
  const b = Buffer.from(String(headerValue ?? ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// PhonePe response `code` → our internal payment.state
export const mapPhonePeCode = (code) => {
  if (code === "PAYMENT_SUCCESS") return SUCCESS;
  if (code === "PAYMENT_PENDING" || code === "PAYMENT_INITIATED") return PENDING;
  return FAILED; // PAYMENT_ERROR / PAYMENT_DECLINED / TIMED_OUT / INTERNAL_SERVER_ERROR / ...
};

// ═════════════════════════════════════════════════════════════════════════════
// Standard Checkout V2 (PHONEPE_API_VERSION=V2)
// ═════════════════════════════════════════════════════════════════════════════

// OAuth token, cached until shortly before PhonePe's `expires_at`; concurrent
// callers share one in-flight refresh. The secret is never logged.
let tokenCache = { token: "", expiresAtMs: 0 };
let tokenInflight = null;
const TOKEN_SKEW_MS = 5 * 60 * 1000;
export const _resetPhonePeTokenCache = () => { tokenCache = { token: "", expiresAtMs: 0 }; tokenInflight = null; };

const getAccessToken = async (timeoutMs = 10000) => {
  if (tokenCache.token && Date.now() < tokenCache.expiresAtMs - TOKEN_SKEW_MS) return tokenCache.token;
  if (tokenInflight) return tokenInflight;
  tokenInflight = (async () => {
    const { clientId, clientSecret, clientVersion, v2 } = cfg();
    const body = new URLSearchParams({
      client_id: clientId, client_version: clientVersion,
      client_secret: clientSecret, grant_type: "client_credentials",
    }).toString();
    const res = await axios.post(`${v2.auth}/v1/oauth/token`, body, {
      headers: { "Content-Type": "application/x-www-form-urlencoded" }, timeout: Math.min(timeoutMs, 10000),
    });
    const token = res.data?.access_token;
    if (!token) throw new Error("PhonePe returned no access token");
    // PhonePe documents expires_at as an epoch timestamp (seconds in its samples). Accept ms too;
    // if it is missing or already in the past, cache only briefly rather than trust a bad value.
    const exp = Number(res.data?.expires_at);
    const expMs = !Number.isFinite(exp) || exp <= 0 ? 0 : exp > 1e12 ? exp : exp * 1000;
    tokenCache = { token, expiresAtMs: expMs > Date.now() ? expMs : Date.now() + 6 * 60 * 1000 };
    return token;
  })().finally(() => { tokenInflight = null; });
  return tokenInflight;
};

// One authenticated V2 call; a 401 drops the cached token and retries once.
const v2Request = async ({ method, path, data, timeoutMs = 10000 }) => {
  const { v2 } = cfg();
  const call = async () => axios.request({
    method, url: `${v2.api}${path}`, data, timeout: timeoutMs,
    headers: { "Content-Type": "application/json", Authorization: `O-Bearer ${await getAccessToken(timeoutMs)}` },
  });
  try { return await call(); }
  catch (err) {
    if (err.response?.status !== 401) throw err;
    tokenCache = { token: "", expiresAtMs: 0 };
    return call();
  }
};

// V2 order `state` → our payment.state. Unknown values are PENDING (never
// SUCCESS, and not recorded as a failure either).
export const mapPhonePeV2State = (state) => {
  const s = String(state || "").toUpperCase();
  if (s === "COMPLETED") return SUCCESS;
  if (s === "FAILED") return FAILED;
  return PENDING;
};

const fetchPhonePeStatusV2 = async (merchantOrderId, { timeoutMs = 10000 } = {}) => {
  let res;
  try {
    res = await v2Request({
      method: "get",
      path: `/checkout/v2/order/${encodeURIComponent(merchantOrderId)}/status?details=false`,
      timeoutMs,
    });
  } catch (err) {
    console.error("PhonePe v2 /status error:", err.response?.status || err.code || err.message);
    const e = new Error("Could not reach PhonePe to check payment status");
    e.statusCode = 502; throw e;
  }
  const d = res.data || {};
  // Identity: if PhonePe echoes our merchantOrderId it must be the one we asked about.
  if (typeof d.merchantOrderId === "string" && d.merchantOrderId && d.merchantOrderId !== merchantOrderId) {
    console.error("PhonePe v2 /status: response is for a different merchantOrderId — ignored");
    const e = new Error("PhonePe status response does not match the order"); e.statusCode = 502; throw e;
  }
  const details = Array.isArray(d.paymentDetails) ? d.paymentDetails : [];
  const completed = details.find((x) => String(x?.state || "").toUpperCase() === "COMPLETED");
  let state = mapPhonePeV2State(d.state);
  let code = String(d.state || "");
  // Fail closed: the root state is authoritative (PhonePe docs), but a COMPLETED order whose
  // reported attempts contain no COMPLETED one is inconsistent — never count it as paid.
  if (state === SUCCESS && details.some((x) => x?.state) && !completed) { state = PENDING; code = "COMPLETED_WITHOUT_COMPLETED_ATTEMPT"; }
  return {
    state, code,
    phonepeTransactionId: (completed || details[0])?.transactionId || "",
    amount: d.amount ?? null,
    currency: d.currency || completed?.currency || null,
    phonepeOrderId: d.orderId || "",
  };
};

// ── Webhook (V2): Authorization = SHA256("username:password") ───────────────
// Dedicated credentials (PHONEPE_WEBHOOK_USERNAME / _PASSWORD) — NOT the API
// client id/secret. The header is compared in constant time. PhonePe's docs do
// not state the digest encoding; lowercase hex is accepted, with an optional
// "SHA256 "/"SHA256:" prefix and any letter case tolerated.
export const verifyWebhookAuth = (headerValue) => {
  const user = process.env.PHONEPE_WEBHOOK_USERNAME || "";
  const pass = process.env.PHONEPE_WEBHOOK_PASSWORD || "";
  if (!user || !pass) return false;
  const got = String(headerValue ?? "").trim().replace(/^sha-?256\s*[:=]?\s*/i, "").toLowerCase();
  if (!got) return false;
  // Hash both sides so the compared buffers always have equal length.
  const a = crypto.createHash("sha256").update(sha256(`${user}:${pass}`)).digest();
  const b = crypto.createHash("sha256").update(got).digest();
  return crypto.timingSafeEqual(a, b);
};

export const ORDER_WEBHOOK_EVENTS = Object.freeze([
  "checkout.order.completed", "checkout.order.failed", "pg.order.completed", "pg.order.failed",
]);
// pg.refund.accepted appears only in PhonePe's Node SDK enum (not the REST table); it is harmless to accept —
// the refund state is always read from the refund status API anyway.
export const REFUND_WEBHOOK_EVENTS = Object.freeze(["pg.refund.completed", "pg.refund.failed", "pg.refund.accepted"]);

/**
 * Pure. Classify a webhook body WITHOUT trusting it for any state:
 * { kind: "ORDER"|"REFUND"|"IGNORED"|"INVALID", ... ids }.
 * The event/state in the body only tells us which order to re-check; the
 * outcome always comes from PhonePe's status API.
 */
export const parseWebhookEvent = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { kind: "INVALID", reason: "BODY" };
  const event = typeof body.event === "string" ? body.event : "";
  const p = body.payload;
  if (!event) return { kind: "INVALID", reason: "NO_EVENT" };
  const isOrder = ORDER_WEBHOOK_EVENTS.includes(event);
  const isRefund = REFUND_WEBHOOK_EVENTS.includes(event);
  if (!isOrder && !isRefund) return { kind: "IGNORED", event };
  if (!p || typeof p !== "object") return { kind: "INVALID", reason: "NO_PAYLOAD", event };
  const idOk = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,63}$/.test(v);
  const merchantId = typeof p.merchantId === "string" ? p.merchantId : "";
  const amount = p.amount === undefined || p.amount === null ? null : Number(p.amount);
  if (isOrder) {
    if (!idOk(p.merchantOrderId)) return { kind: "INVALID", reason: "NO_ORDER_ID", event };
    return { kind: "ORDER", event, merchantOrderId: p.merchantOrderId, merchantId, amount };
  }
  // PhonePe's refund samples differ: only the CARD variant carries merchantRefundId; all carry
  // originalMerchantOrderId. Accept either id (a body with neither is useless → 400).
  const refundId = idOk(p.merchantRefundId) ? p.merchantRefundId : "";
  const original = idOk(p.originalMerchantOrderId) ? p.originalMerchantOrderId : "";
  if (!refundId && !original) return { kind: "INVALID", reason: "NO_REFUND_ID", event };
  return { kind: "REFUND", event, merchantRefundId: refundId, originalMerchantOrderId: original, merchantId, amount };
};

/** Configured merchant id, when the gateway knows it (V2 may leave it blank). */
export const configuredMerchantId = () => cfg().merchantId;

// ── Refunds ─────────────────────────────────────────────────────────────────
// Initiation is ADMIN-driven only (services/paymentReconService.js requestRefund);
// the state we store always comes from PhonePe's refund status API, never from a
// webhook body. V2: POST /payments/v2/refund + GET /payments/v2/refund/{id}/status.
// V1: POST /pg/v1/refund + the ordinary /pg/v1/status/{mid}/{refundTxnId}. The V1
// request shape follows PhonePe's V1 docs but has NOT been exercised against the
// sandbox — treat it as UNVERIFIED until a sandbox refund succeeds.
export const REFUND_STATES = Object.freeze({ PENDING: "PENDING", COMPLETED: "COMPLETED", FAILED: "FAILED" });

/** Start a full refund of one successful attempt. Throws err.definite=true when PhonePe clearly refused it. */
export const initiatePhonePeRefund = async ({ merchantTransactionId, merchantRefundId, amount, callbackUrl }) => {
  if (!isPhonePeConfigured()) { const e = new Error("PhonePe is not configured"); e.statusCode = 503; throw e; }
  const c = cfg();
  try {
    if (c.version === "V2") {
      const res = await v2Request({ method: "post", path: "/payments/v2/refund",
        data: { merchantRefundId, originalMerchantOrderId: merchantTransactionId, amount } });
      return { accepted: true, code: String(res.data?.state || "PENDING") };
    }
    const payload = { merchantId: c.merchantId, merchantUserId: `U${merchantTransactionId}`.slice(0, 35),
      originalTransactionId: merchantTransactionId, merchantTransactionId: merchantRefundId, amount, callbackUrl };
    const base64 = Buffer.from(JSON.stringify(payload)).toString("base64");
    const path = "/pg/v1/refund";
    const res = await axios.post(`${c.host}${path}`, { request: base64 }, {
      headers: { "Content-Type": "application/json", "X-VERIFY": signRequest(base64, path), accept: "application/json" },
      timeout: 15000,
    });
    if (res.data?.success === false) { const e = new Error("PhonePe refused the refund"); e.definite = true; e.code = res.data?.code; throw e; }
    return { accepted: true, code: String(res.data?.code || "") };
  } catch (err) {
    if (err.definite) throw err;
    const st = err.response?.status;
    const e = new Error(st >= 400 && st < 500 ? "PhonePe refused the refund request" : "Could not reach PhonePe to start the refund");
    e.definite = Boolean(st && st >= 400 && st < 500);   // 4xx = refused; anything else = outcome unknown
    e.statusCode = e.definite ? 422 : 502;
    console.error("PhonePe refund error:", st || err.code || err.message);
    throw e;
  }
};

/** Refund state straight from PhonePe: { state, amount }. */
export const fetchPhonePeRefundStatus = async (merchantRefundId, { expectedOriginal = "", timeoutMs = 10000 } = {}) => {
  if (!isPhonePeConfigured()) { const e = new Error("PhonePe is not configured"); e.statusCode = 503; throw e; }
  const c = cfg();
  try {
    if (c.version === "V2") {
      const res = await v2Request({ method: "get", path: `/payments/v2/refund/${encodeURIComponent(merchantRefundId)}/status`, timeoutMs });
      const orig = res.data?.originalMerchantOrderId;
      if (expectedOriginal && typeof orig === "string" && orig && orig !== expectedOriginal) {
        throw Object.assign(new Error("refund identity mismatch"), { identity: true });
      }
      const st = String(res.data?.state || "").toUpperCase();
      return { state: st === "COMPLETED" ? "COMPLETED" : st === "FAILED" ? "FAILED" : "PENDING", amount: res.data?.amount ?? null };
    }
    const path = `/pg/v1/status/${c.merchantId}/${merchantRefundId}`;
    const res = await axios.get(`${c.host}${path}`, {
      headers: { "Content-Type": "application/json", "X-VERIFY": signPath(path), "X-MERCHANT-ID": c.merchantId, accept: "application/json" },
      timeout: 15000,
    });
    const m = mapPhonePeCode(res.data?.code);
    return { state: m === SUCCESS ? "COMPLETED" : m === PENDING ? "PENDING" : "FAILED", amount: res.data?.data?.amount ?? null };
  } catch (err) {
    console.error("PhonePe refund status error:", err.response?.status || err.code || err.message);
    const e = new Error("Could not reach PhonePe to check refund status"); e.statusCode = 502; throw e;
  }
};

// ── Initiate a payment for an order ─────────────────────────────────────────
// Amount is ALWAYS derived from order.total server-side — never from the client.
export const initiatePhonePePayment = async ({ order, redirectUrl, callbackUrl, models = null }) => {
  if (!isPhonePeConfigured()) {
    const e = new Error("PhonePe is not configured on the server");
    e.statusCode = 503; throw e;
  }
  if (order.paymentStatus === "PAID") {
    const e = new Error("This order is already paid");
    e.statusCode = 409; throw e;
  }

  const { merchantId, host } = cfg();
  if (!host) { const e = new Error("PhonePe environment is not configured correctly"); e.statusCode = 503; throw e; }
  // One transaction id per attempt (<=35 chars, [a-zA-Z0-9_-]).
  // T + last 12 hex of the order id + 8 (time) + 6 random = 27 chars (PhonePe allows more). Two taps in
  // the same millisecond still get different ids; the unique index is the backstop. Lookup is by id
  // in PaymentAttempt, so the order part is only for humans reading a PhonePe report.
  const merchantTransactionId = `T${String(order._id).slice(-12)}${Date.now().toString(36)}${randTail(6)}`;
  const amountPaise = expectedAmountPaise(order);
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    const e = new Error("Order total is not payable"); e.statusCode = 400; throw e;
  }
  if (amountPaise < MIN_PAYMENT_PAISE) {
    const e = new Error("Online payment needs an order total of at least ₹1"); e.statusCode = 400; throw e;
  }

  // Every attempt is stored on its own BEFORE PhonePe is called, so a retry can
  // never hide an earlier attempt and a callback for it can always be matched.
  await registerAttempt({ models, order, merchantTransactionId, amountPaise });

  if (cfg().version === "V2") {
    // V2: plain JSON, OAuth bearer. The webhook URL is configured once in the
    // PhonePe Business Dashboard, so `callbackUrl` is not sent.
    let res2;
    try {
      res2 = await v2Request({
        method: "post", path: "/checkout/v2/pay",
        data: {
          merchantOrderId: merchantTransactionId,
          amount: amountPaise,
          expireAfter: V2_EXPIRE_AFTER_S,
          paymentFlow: { type: "PG_CHECKOUT", merchantUrls: { redirectUrl } },
        },
      });
    } catch (err) {
      console.error("PhonePe v2 /pay error:", err.response?.status, err.response?.data?.code || err.message);
      await markAttemptFailed(models, merchantTransactionId, "INITIATE_ERROR");
      const e = new Error("PhonePe did not accept the payment request");
      e.statusCode = 502; throw e;
    }
    const url2 = res2.data?.redirectUrl;
    if (!url2) { await markAttemptFailed(models, merchantTransactionId, "NO_URL"); const e = new Error("PhonePe did not return a payment URL"); e.statusCode = 502; throw e; }
    order.payment = {
      provider: "PHONEPE", merchantTransactionId, amount: amountPaise, state: PENDING,
      phonepeTransactionId: "", lastCheckedAt: new Date(), raw: { initiate: res2.data?.state || "" },
    };
    await order.save();
    return { redirectUrl: url2, merchantTransactionId };
  }

  const payload = {
    merchantId,
    merchantTransactionId,
    merchantUserId: `U${String(order.user || order._id)}`.slice(0, 35),
    amount: amountPaise,
    redirectUrl,
    redirectMode: "REDIRECT",
    callbackUrl,
    ...(order.guestPhone
      ? { mobileNumber: String(order.guestPhone).replace(/\D/g, "").slice(-10) }
      : {}),
    paymentInstrument: { type: "PAY_PAGE" },
  };

  const base64 = Buffer.from(JSON.stringify(payload)).toString("base64");
  const path = "/pg/v1/pay";

  let res;
  try {
    res = await axios.post(
      `${host}${path}`,
      { request: base64 },
      {
        headers: {
          "Content-Type": "application/json",
          "X-VERIFY": signRequest(base64, path),
          accept: "application/json",
        },
        timeout: 15000,
      },
    );
  } catch (err) {
    console.error("PhonePe /pay error:", err.response?.status, err.response?.data?.code || err.message);
    await markAttemptFailed(models, merchantTransactionId, "INITIATE_ERROR");
    const e = new Error(err.response?.data?.message || "PhonePe did not accept the payment request");
    e.statusCode = 502; throw e;
  }

  const url = res.data?.data?.instrumentResponse?.redirectInfo?.url;
  if (!res.data?.success || !url) {
    await markAttemptFailed(models, merchantTransactionId, "NO_URL");
    const e = new Error(res.data?.message || "PhonePe did not return a payment URL");
    e.statusCode = 502; throw e;
  }

  order.payment = {
    provider: "PHONEPE",
    merchantTransactionId,
    amount: amountPaise,
    state: PENDING,
    phonepeTransactionId: "",
    lastCheckedAt: new Date(),
    raw: { initiate: res.data?.code || "" },
  };
  await order.save();

  return { redirectUrl: url, merchantTransactionId };
};

// ── Ask PhonePe for the current status of an order's latest attempt ─────────
export const fetchPhonePeStatus = async ({ order, merchantTransactionId = null, timeoutMs = null }) => {
  if (!isPhonePeConfigured()) {
    const e = new Error("PhonePe is not configured"); e.statusCode = 503; throw e;
  }
  const mtid = merchantTransactionId || order.payment?.merchantTransactionId;
  if (!mtid) {
    const e = new Error("No PhonePe payment was started for this order"); e.statusCode = 400; throw e;
  }

  if (cfg().version === "V2") return fetchPhonePeStatusV2(mtid, timeoutMs ? { timeoutMs } : {});

  const { merchantId, host } = cfg();
  if (!host) { const e = new Error("PhonePe environment is not configured correctly"); e.statusCode = 503; throw e; }
  const path = `/pg/v1/status/${merchantId}/${mtid}`;

  let res;
  try {
    res = await axios.get(`${host}${path}`, {
      headers: {
        "Content-Type": "application/json",
        "X-VERIFY": signPath(path),
        "X-MERCHANT-ID": merchantId,
        accept: "application/json",
      },
      timeout: 15000,
    });
  } catch (err) {
    console.error("PhonePe /status error:", err.response?.status, err.response?.data || err.message);
    const e = new Error("Could not reach PhonePe to check payment status");
    e.statusCode = 502; throw e;
  }

  return {
    state: mapPhonePeCode(res.data?.code),
    code: res.data?.code || "",
    phonepeTransactionId: res.data?.data?.transactionId || "",
    amount: res.data?.data?.amount ?? null,
  };
};

// ── Decode a PhonePe callback body ({ response: "<base64>" }) ───────────────
export const decodeCallback = (body) => {
  const b64 = body?.response;
  if (!b64) return null;
  try {
    const json = JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
    return {
      merchantId: json?.data?.merchantId || "",
      merchantTransactionId:
        json?.data?.merchantTransactionId || json?.data?.merchantOrderId || "",
      state: mapPhonePeCode(json?.code),
      code: json?.code || "",
      phonepeTransactionId: json?.data?.transactionId || "",
      amount: json?.data?.amount ?? null,
    };
  } catch {
    return null;
  }
};

// ── Apply a gateway result to an order — atomic, idempotent ─────────────────
// `result` is { state, code, phonepeTransactionId, amount } from either
// decodeCallback or fetchPhonePeStatus. Returns { order, changed, mismatch }.
//
// Finalised attempts (SUCCESS, AMOUNT_MISMATCH) are never changed again — a
// duplicate / late / contradictory callback or poll is a no-op. A FAILED
// attempt may still become SUCCESS on a later VERIFIED result (the money was
// in fact taken), but never the other way round.
//
// SUCCESS is accepted only if the reported amount equals the attempt's amount
// AND that still equals the order's current total (checkPaidAmount). Both are
// re-asserted in the update filter, so an order edited between our read and
// our write can't be marked PAID for the old amount.
const applyToCurrentAttempt = async ({ models, orderId, merchantTransactionId, result }) => {
  const { Order } = models;
  const match = { _id: orderId, "payment.merchantTransactionId": merchantTransactionId };
  const now = new Date();

  if (result.state === SUCCESS) {
    const current = await Order.findById(orderId);
    if (!current || current.payment?.merchantTransactionId !== merchantTransactionId) {
      return { order: current, changed: false, mismatch: false };
    }
    if (FINAL_STATES.includes(current.payment?.state)) {
      return { order: current, changed: false, mismatch: current.payment.state === AMOUNT_MISMATCH };
    }

    const check = checkPaidAmount({ order: current, reportedAmount: result.amount, reportedCurrency: result.currency });
    if (!check.ok) {
      const flagged = await Order.findOneAndUpdate(
        { ...match, "payment.state": { $nin: FINAL_STATES } },
        {
          $set: {
            "payment.state": AMOUNT_MISMATCH,
            "payment.lastCheckedAt": now,
            "payment.raw": {
              code: result.code || "PAYMENT_SUCCESS",
              mismatch: check.reason,
              reportedAmount: check.reported,
              expectedAmount: check.expected,
            },
          },
        },
        { returnDocument: "after" },
      );
      // No PII — order ref + amounts only. Money may have been taken: a person
      // must refund or re-bill (there is no automatic refund yet).
      console.error(
        `⚠️ PhonePe amount mismatch on order ${current.orderId || current._id} (${check.reason}): ` +
        `reported ${check.reported ?? "none"} paise, expected ${check.expected} paise — NOT marked paid; needs review`,
      );
      await flagRecon(Order, orderId, "AMOUNT_MISMATCH", merchantTransactionId);
      return { order: (await Order.findById(orderId)) || flagged, changed: false, mismatch: true };
    }

    if (current.paymentStatus === "PAID") {
      // Already settled (by another attempt, or staff took cash). This money is a
      // DUPLICATE: record the attempt as successful and flag it for refund review,
      // but never touch the bill (paidAt / method / who collected stay as they were).
      const dup = await Order.findOneAndUpdate(
        { ...match, "payment.state": { $nin: FINAL_STATES }, paymentStatus: "PAID" },
        { $set: {
          "payment.state": SUCCESS,
          "payment.phonepeTransactionId": result.phonepeTransactionId || "",
          "payment.lastCheckedAt": now,
          "payment.raw": { code: result.code || "PAYMENT_SUCCESS" },
        } },
        { returnDocument: "after" },
      );
      if (dup) {
        await flagRecon(Order, orderId, "DUPLICATE_PAYMENT", merchantTransactionId);
        return { order: await Order.findById(orderId), changed: true, mismatch: false };
      }
      // lost a race (state became final, or paymentStatus changed) — handled below
    }

    const updated = await Order.findOneAndUpdate(
      {
        ...match,
        "payment.state": { $nin: FINAL_STATES },
        "payment.amount": check.reported,
        total: current.total,
        paymentStatus: { $ne: "PAID" },
      },
      {
        $set: {
          paymentStatus: "PAID",
          paymentMethod: "Online",
          // The customer paid the gateway — no employee collected it
          // (staffReportService lists it as "Online gateway").
          paidBy: null,
          paidAt: now,
          "payment.state": SUCCESS,
          "payment.paidAttemptId": merchantTransactionId,
          "payment.phonepeTransactionId": result.phonepeTransactionId || "",
          "payment.lastCheckedAt": now,
          "payment.raw": { code: result.code || "PAYMENT_SUCCESS" },
        },
      },
      { returnDocument: "after" },
    );
    if (updated) {
      if (updated.status === "CANCELLED") {
        // Verified money for an order that was cancelled (e.g. paid after the pay-first
        // deadline). It stays CANCELLED — nothing reaches the kitchen — and is queued
        // for an admin to refund / resolve.
        await flagRecon(Order, orderId, "LATE_PAYMENT", merchantTransactionId);
        return { order: await Order.findById(orderId), changed: true, mismatch: false };
      }
      return { order: updated, changed: true, mismatch: false };
    }
    // Lost a race: either another path already finalised it (fine), or the
    // order total changed under us — re-run once against the fresh order so
    // the latter is recorded as a mismatch instead of silently ignored.
    const fresh = await Order.findById(orderId);
    if (fresh && !FINAL_STATES.includes(fresh.payment?.state)) {
      return applyToCurrentAttempt({ models, orderId, merchantTransactionId, result });
    }
    return { order: fresh, changed: false, mismatch: fresh?.payment?.state === AMOUNT_MISMATCH };
  }

  if (result.state === FAILED) {
    // Deliberately does NOT touch paymentStatus — the order stays
    // PENDING_VERIFICATION so the customer can retry or pay cash. We only
    // record that this attempt failed.
    const updated = await Order.findOneAndUpdate(
      { ...match, "payment.state": { $nin: [...FINAL_STATES, FAILED] } },
      {
        $set: {
          "payment.state": FAILED,
          "payment.lastCheckedAt": now,
          "payment.raw": { code: result.code || "PAYMENT_ERROR" },
        },
      },
      { returnDocument: "after" },
    );
    return { order: updated || (await Order.findById(orderId)), changed: Boolean(updated), mismatch: false };
  }

  // PENDING — just stamp the check time.
  const updated = await Order.findOneAndUpdate(
    { ...match, "payment.state": PENDING },
    { $set: { "payment.lastCheckedAt": now } },
    { returnDocument: "after" },
  );
  return { order: updated || (await Order.findById(orderId)), changed: false, mismatch: false };
};

// ═════════════════════════════════════════════════════════════════════════════
// Payment ATTEMPTS — one row per gateway attempt (PaymentAttempt)
// ═════════════════════════════════════════════════════════════════════════════
// Order.payment mirrors the CURRENT (latest) attempt so older code and screens
// keep working; PaymentAttempt keeps every attempt, so an earlier one that
// succeeds after a retry is still matched, verified and reconciled.
const FIRST_CHECK_MS = 30 * 1000;
export const RECON_MAX_CHECKS = 12;

// ── PhonePe V2 status polling (UAT checklist, mandatory while PENDING) ──────────
// first check 20–25 s after initiation; then every 3 s for 30 s, every 6 s for 60 s, every 10 s
// for 60 s, every 30 s for 60 s, then every 1 min until a final state or the order's expireAfter.
export const V2_FIRST_CHECK_MS = 22 * 1000;
/** Poll for the order's lifetime plus a 5-minute grace, then give up (EXPIRED; Admin re-check remains). */
export const V2_POLL_WINDOW_MS = (V2_EXPIRE_AFTER_S + 300) * 1000;
export const v2PollDelayMs = (ageMs) => (ageMs < 55_000 ? 3_000 : ageMs < 115_000 ? 6_000 : ageMs < 175_000 ? 10_000 : ageMs < 235_000 ? 30_000 : 60_000);
const isV2Mode = () => phonePeApiVersion() === "V2";
/** Delay before the next check of an attempt. V1: exponential back-off. V2: PhonePe's schedule by attempt age. */
export const nextReconDelayMs = ({ checkCount = 0, ageMs = 0 } = {}) => (isV2Mode() ? v2PollDelayMs(ageMs) : reconDelayMs(checkCount));
/** Hard cap on checks per attempt (V2 is bounded by age instead; the cap is only a runaway guard). */
export const maxReconChecks = () => (isV2Mode() ? 500 : RECON_MAX_CHECKS);
/** True once an attempt has been polled long enough. */
export const reconWindowExpired = ({ checkCount = 0, ageMs = 0 } = {}) => (isV2Mode() ? ageMs >= V2_POLL_WINDOW_MS : checkCount >= RECON_MAX_CHECKS);
/** Exponential back-off between status checks: 30s, 60s, 2m, 4m, 8m, then every 15m. */
export const reconDelayMs = (checkCount) => Math.min(FIRST_CHECK_MS * 2 ** Math.max(0, checkCount), 15 * 60 * 1000);

/** Create the PENDING attempt row (and a row for an older legacy attempt that has none). No-op without models.PaymentAttempt. */
export const registerAttempt = async ({ models, order, merchantTransactionId, amountPaise }) => {
  const PA = models?.PaymentAttempt;
  if (!PA) return;
  const now = new Date();
  const old = order.payment;
  if (old?.merchantTransactionId && old.merchantTransactionId !== merchantTransactionId) {
    await PA.updateOne(
      { merchantTransactionId: old.merchantTransactionId },
      { $setOnInsert: {
        order: order._id, provider: "PHONEPE", amount: Number(old.amount) || 0,
        state: old.state === "CREATED" ? PENDING : (old.state || PENDING),
        phonepeTransactionId: old.phonepeTransactionId || "", nextCheckAt: now, checkCount: 0,
        role: old.paidAttemptId === old.merchantTransactionId ? "PRIMARY" : "",
      } },
      { upsert: true },
    );
  }
  await PA.create({
    order: order._id, merchantTransactionId, amount: amountPaise, state: PENDING, checkCount: 0,
    nextCheckAt: new Date(now.getTime() + (isV2Mode() ? V2_FIRST_CHECK_MS : FIRST_CHECK_MS)), lastCheckedAt: now,
  });
};

export const markAttemptFailed = async (models, merchantTransactionId, code) => {
  try {
    await models?.PaymentAttempt?.updateOne(
      { merchantTransactionId, state: PENDING },
      { $set: { state: FAILED, nextCheckAt: null, raw: { code } } },
    );
  } catch (e) { console.error("markAttemptFailed:", e.message); }
};

/** Find the order a gateway id belongs to: any attempt of any order, or (legacy) Order.payment. */
export const findOrderByAttemptId = async (models, merchantTransactionId) => {
  if (!merchantTransactionId || typeof merchantTransactionId !== "string") return null;
  const att = models.PaymentAttempt ? await models.PaymentAttempt.findOne({ merchantTransactionId }) : null;
  if (att) { const o = await models.Order.findById(att.order); if (o) return o; }
  return models.Order.findOne({ "payment.merchantTransactionId": merchantTransactionId });
};

/**
 * Flag an order for payment review. The FIRST open reason wins (a later issue only
 * adds its attempt id to the list); a RESOLVED order can be re-opened by a new one.
 */
export const flagRecon = async (Order, orderId, reason, attemptId) => {
  const now = new Date();
  await Order.findOneAndUpdate(
    { _id: orderId, $or: [{ "paymentRecon.reason": "" }, { "paymentRecon.reason": { $exists: false } }, { "paymentRecon.status": "RESOLVED" }] },
    { $set: { "paymentRecon.reason": reason, "paymentRecon.status": "OPEN", "paymentRecon.flaggedAt": now,
              "paymentRecon.resolvedAt": null, "paymentRecon.note": "" } },
    { returnDocument: "after" },
  );
  if (attemptId) await Order.updateOne({ _id: orderId }, { $addToSet: { "paymentRecon.attemptIds": attemptId } });
  console.warn(`⚠️ payment review: order ${orderId} ${reason} (attempt ${attemptId || "-"})`);
};

// Copy the outcome of a CURRENT-attempt apply onto its PaymentAttempt row.
const mirrorAttempt = async ({ models, merchantTransactionId, order, actor }) => {
  const PA = models.PaymentAttempt;
  const p = order?.payment;
  if (!PA || !p || p.merchantTransactionId !== merchantTransactionId) return;
  const set = { state: p.state === "CREATED" ? PENDING : p.state, lastCheckedAt: new Date(), phonepeTransactionId: p.phonepeTransactionId || "" };
  if (p.state === SUCCESS) {
    set.paidAmount = Number(p.amount) || 0;
    set.role = p.paidAttemptId === merchantTransactionId ? (order.status === "CANCELLED" ? "LATE" : "PRIMARY") : "DUPLICATE";
    set.nextCheckAt = null;
  } else if (p.state === AMOUNT_MISMATCH) {
    set.paidAmount = Number(p.raw?.reportedAmount) || 0; set.role = "MISMATCH"; set.nextCheckAt = null;
  } else if (p.state === FAILED) set.nextCheckAt = null;
  if (actor) set.checkedBy = actor;
  await PA.updateOne({ merchantTransactionId, state: { $nin: FINAL_STATES } }, { $set: set });
};

// A gateway result for an attempt that is NOT the order's latest one (the customer
// retried, then the earlier attempt succeeded). Verified like any other: attempt
// amount must match, and the order is paid only if it is still unpaid at that amount.
const applyToOtherAttempt = async ({ models, orderId, merchantTransactionId, result, actor }) => {
  const { Order, PaymentAttempt } = models;
  const now = new Date();
  const order = await Order.findById(orderId);
  const attempt = await PaymentAttempt.findOne({ merchantTransactionId, order: orderId });
  const noop = async () => ({ order: await Order.findById(orderId), changed: false, mismatch: false });
  if (!order || !attempt) return noop();
  if (FINAL_STATES.includes(attempt.state)) return { order, changed: false, mismatch: attempt.state === AMOUNT_MISMATCH };

  if (result.state === FAILED) {
    await PaymentAttempt.updateOne({ _id: attempt._id, state: { $nin: FINAL_STATES } },
      { $set: { state: FAILED, nextCheckAt: null, lastCheckedAt: now, raw: { code: result.code || "PAYMENT_ERROR" } } });
    return noop();
  }
  if (result.state !== SUCCESS) {
    await PaymentAttempt.updateOne({ _id: attempt._id, state: PENDING }, { $set: { lastCheckedAt: now } });
    return noop();
  }

  const reported = result.amount === null || result.amount === undefined || result.amount === "" ? NaN : Number(result.amount);
  const claimMismatch = async (reason) => {
    const m = await PaymentAttempt.findOneAndUpdate({ _id: attempt._id, state: { $nin: FINAL_STATES } },
      { $set: { state: AMOUNT_MISMATCH, role: "MISMATCH", paidAmount: Number.isFinite(reported) ? reported : 0, nextCheckAt: null,
                lastCheckedAt: now, raw: { code: result.code || "PAYMENT_SUCCESS", mismatch: reason } } }, { returnDocument: "after" });
    if (m) await flagRecon(Order, orderId, "AMOUNT_MISMATCH", merchantTransactionId);
    console.error(`⚠️ PhonePe amount mismatch on older attempt of order ${order.orderId || orderId} (${reason}) — NOT marked paid; needs review`);
    return { order: await Order.findById(orderId), changed: Boolean(m), mismatch: true };
  };
  if (result.currency && String(result.currency).toUpperCase() !== "INR") return claimMismatch("CURRENCY_DIFFERS");
  if (!Number.isFinite(reported) || reported !== attempt.amount) return claimMismatch("AMOUNT_DIFFERS");
  // The attempt was for the right amount when it started, but the bill has changed since:
  // paying the old amount must not settle the new bill (same rule as checkPaidAmount).
  if (order.paymentStatus !== "PAID" && attempt.amount !== expectedAmountPaise(order)) return claimMismatch("ORDER_TOTAL_CHANGED");

  const claimed = await PaymentAttempt.findOneAndUpdate(
    { _id: attempt._id, state: { $nin: FINAL_STATES } },
    { $set: { state: SUCCESS, paidAmount: reported, phonepeTransactionId: result.phonepeTransactionId || "",
              nextCheckAt: null, lastCheckedAt: now, raw: { code: result.code || "PAYMENT_SUCCESS" } } },
    { returnDocument: "after" });
  if (!claimed) return noop();                       // duplicate delivery — another path won

  // The bill must still be that amount, else this is money for a different bill.
  const paid = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: { $ne: "PAID" }, total: order.total },
    { $set: { paymentStatus: "PAID", paymentMethod: "Online", paidBy: null, paidAt: now, "payment.paidAttemptId": merchantTransactionId } },
    { returnDocument: "after" });
  if (paid) {
    if (paid.status === "CANCELLED") {
      await PaymentAttempt.updateOne({ _id: attempt._id }, { $set: { role: "LATE" } });
      await flagRecon(Order, orderId, "LATE_PAYMENT", merchantTransactionId);
    } else {
      await PaymentAttempt.updateOne({ _id: attempt._id }, { $set: { role: "PRIMARY" } });
    }
    return { order: await Order.findById(orderId), changed: true, mismatch: false };
  }
  const fresh = await Order.findById(orderId);
  if (fresh?.paymentStatus === "PAID") {
    await PaymentAttempt.updateOne({ _id: attempt._id }, { $set: { role: "DUPLICATE" } });
    await flagRecon(Order, orderId, "DUPLICATE_PAYMENT", merchantTransactionId);
  } else {
    await PaymentAttempt.updateOne({ _id: attempt._id }, { $set: { role: "MISMATCH", state: AMOUNT_MISMATCH } });
    await flagRecon(Order, orderId, "AMOUNT_MISMATCH", merchantTransactionId);
  }
  return { order: await Order.findById(orderId), changed: true, mismatch: fresh?.paymentStatus !== "PAID" };
};

/**
 * Apply a VERIFIED gateway result for ONE attempt of an order. Routes to the
 * current-attempt path (Order.payment) or, for an earlier attempt, the
 * PaymentAttempt path; then mirrors the outcome onto the attempt row.
 * Returns { order, changed, mismatch }. `actor` (optional) records a manual re-check.
 */
export const applyPhonePeResult = async ({ models, orderId, merchantTransactionId, result, actor = null }) => {
  const order = await models.Order.findById(orderId);
  if (!order) return { order: null, changed: false, mismatch: false };
  const isCurrent = order.payment?.merchantTransactionId === merchantTransactionId;
  if (isCurrent || !models.PaymentAttempt) {
    const out = await applyToCurrentAttempt({ models, orderId, merchantTransactionId, result });
    await mirrorAttempt({ models, merchantTransactionId, order: out.order, actor });
    return out;
  }
  const out = await applyToOtherAttempt({ models, orderId, merchantTransactionId, result, actor });
  if (actor) await models.PaymentAttempt.updateOne({ merchantTransactionId }, { $set: { checkedBy: actor, lastCheckedAt: new Date() } });
  return out;
};
