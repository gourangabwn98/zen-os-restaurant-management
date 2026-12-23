// config/securityCheck.js
// ─────────────────────────────────────────────────────────────────────────────
// Startup self-check of the deployment settings that security depends on.
// Never prints a secret value. Only a missing JWT_SECRET stops the server
// (nothing can be signed safely without it); everything else is a loud
// warning so an existing deployment keeps running while it gets fixed.
// ─────────────────────────────────────────────────────────────────────────────

import { resolvePhonePeEnv, PHONEPE_ENVS } from "../utils/phonePeEnv.js";

/** Pure: env → { fatal: [], warnings: [] } (unit-tested). */
export const checkSecurityConfig = (env = process.env) => {
  const fatal = [], warnings = [];
  const get = (k) => (typeof env[k] === "string" ? env[k].trim() : "");
  const prod = get("NODE_ENV") === "production";
  const secret = get("JWT_SECRET");

  if (!secret) fatal.push("JWT_SECRET is not set — no login token can be signed safely.");
  else if (secret.length < 48 || new Set(secret).size < 16)
    warnings.push("JWT_SECRET is short or low-variety — use a random value of 64+ characters (see .env.example).");

  const sms = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_PHONE"].every((k) => get(k))
    || ["MSG91_AUTH_KEY", "MSG91_SENDER_ID", "MSG91_TEMPLATE_ID"].every((k) => get(k));
  if (prod && !sms)
    warnings.push("No SMS provider (Twilio / MSG91) — staff SMS-OTP login (Kitchen app) cannot work; codes only appear in the server log.");
  if (get("OTP_DEV_ECHO") === "true")
    warnings.push(prod ? "OTP_DEV_ECHO=true is IGNORED in production — remove it." : "OTP_DEV_ECHO=true — OTPs are returned in API responses (local testing only).");

  if (prod && !get("TZ"))
    warnings.push("TZ is not set — attendance / payroll days follow the server clock (UTC on most hosts). Set TZ=Asia/Kolkata.");
  if (prod && !["FIREBASE_PROJECT_ID", "FIREBASE_CLIENT_EMAIL", "FIREBASE_PRIVATE_KEY"].every((k) => get(k)))
    warnings.push("Firebase Admin is not fully configured — admin and customer phone login will fail.");
  const pp = ["PHONEPE_MERCHANT_ID", "PHONEPE_SALT_KEY"].filter((k) => get(k)).length;
  if (pp === 1) warnings.push("PhonePe is half-configured (need both PHONEPE_MERCHANT_ID and PHONEPE_SALT_KEY).");
  if (pp === 2) {
    // Same parser the gateway uses (utils/phonePeEnv.js) — the two can't disagree.
    const pe = resolvePhonePeEnv(env);
    if (!pe.valid) warnings.push(`${pe.reason} The PhonePe gateway is DISABLED until this is fixed.`);
    else if (prod && pe.env !== PHONEPE_ENVS.PRODUCTION)
      warnings.push("PhonePe is configured but PHONEPE_ENV is SANDBOX — real customers would be sent to the sandbox. Set PHONEPE_ENV=PRODUCTION.");
  }
  // PhonePe Standard Checkout V2 is opt-in (PHONEPE_API_VERSION=V2); V1 stays the default.
  // Names only — a value is never printed.
  const ver = String(get("PHONEPE_API_VERSION")).toUpperCase();
  if (ver && ver !== "V1" && ver !== "V2")
    warnings.push(`PHONEPE_API_VERSION="${ver}" is not recognised — PhonePe V1 is used. Set V1 or V2.`);
  if (ver === "V2") {
    const noKeys = ["PHONEPE_CLIENT_ID", "PHONEPE_CLIENT_SECRET"].filter((k) => !get(k));
    if (noKeys.length) warnings.push(`PHONEPE_API_VERSION=V2 but ${noKeys.join(" + ")} not set — the PhonePe gateway is DISABLED.`);
    if (!get("PHONEPE_CLIENT_VERSION")) warnings.push("PHONEPE_CLIENT_VERSION is not set — defaulting to 1; copy the Client Version shown next to your Client Secret in the PhonePe dashboard.");
    // The webhook password is the only thing authenticating PhonePe's calls to us. Names only, never values.
    const hu = get("PHONEPE_WEBHOOK_USERNAME"), hp = get("PHONEPE_WEBHOOK_PASSWORD");
    if (hu && hp && (hp === hu || hp.length < 16))
      warnings.push("PHONEPE_WEBHOOK_PASSWORD is weak (same as the username, or under 16 characters) — use a long random value in both the dashboard and this server.");
    const noHook = ["PHONEPE_WEBHOOK_USERNAME", "PHONEPE_WEBHOOK_PASSWORD"].filter((k) => !get(k));
    if (noHook.length) warnings.push(`PhonePe V2: ${noHook.join(" + ")} not set — every PhonePe webhook will be rejected (401); payments are then confirmed only by status checks.`);
  } else if (get("PHONEPE_CLIENT_ID") || get("PHONEPE_CLIENT_SECRET")) {
    warnings.push("PHONEPE_CLIENT_ID/SECRET are set but PHONEPE_API_VERSION is not V2 — they are ignored; PhonePe V1 (salt key) is in use.");
  }
  return { fatal, warnings };
};

export const runSecurityCheck = () => {
  const { fatal, warnings } = checkSecurityConfig();
  for (const w of warnings) console.warn(`⚠️  SECURITY CONFIG: ${w}`);
  if (fatal.length) {
    for (const f of fatal) console.error(`⛔ SECURITY CONFIG: ${f}`);
    process.exit(1);
  }
  if (!warnings.length) console.log("🔒 Security config check passed");
};

