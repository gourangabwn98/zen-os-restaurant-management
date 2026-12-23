// test/securityCheck.test.js — run: node test/securityCheck.test.js
import assert from "node:assert/strict";
import { checkSecurityConfig } from "../config/securityCheck.js";

const strong = "a1B2c3D4e5F6g7H8i9J0kLmNoPqRsTuVwXyZ!@#$%^&*()_+qwertyuiopasdfgh";
const base = { NODE_ENV: "production", JWT_SECRET: strong, TZ: "Asia/Kolkata",
  TWILIO_ACCOUNT_SID: "x", TWILIO_AUTH_TOKEN: "y", TWILIO_PHONE: "z",
  FIREBASE_PROJECT_ID: "p", FIREBASE_CLIENT_EMAIL: "e", FIREBASE_PRIVATE_KEY: "k" };

let r = checkSecurityConfig(base);
assert.deepEqual(r, { fatal: [], warnings: [] }, "a complete production config passes");

r = checkSecurityConfig({ ...base, JWT_SECRET: "" });
assert.equal(r.fatal.length, 1);                                  // missing secret is fatal
r = checkSecurityConfig({ ...base, JWT_SECRET: "mysecretkey12345mysecretkey12345" });
assert.ok(r.warnings.some((w) => /JWT_SECRET/.test(w)));          // low-variety secret warns
r = checkSecurityConfig({ ...base, TWILIO_PHONE: "" });
assert.ok(r.warnings.some((w) => /SMS provider/.test(w)));
r = checkSecurityConfig({ ...base, TZ: "" });
assert.ok(r.warnings.some((w) => /TZ is not set/.test(w)));
r = checkSecurityConfig({ ...base, OTP_DEV_ECHO: "true" });
assert.ok(r.warnings.some((w) => /IGNORED in production/.test(w)));
r = checkSecurityConfig({ ...base, PHONEPE_MERCHANT_ID: "m" });
assert.ok(r.warnings.some((w) => /half-configured/.test(w)));
r = checkSecurityConfig({ ...base, PHONEPE_MERCHANT_ID: "m", PHONEPE_SALT_KEY: "s", PHONEPE_ENV: "UAT" });
assert.ok(r.warnings.some((w) => /sandbox/.test(w)));
// PHONEPE_ENV — same parser as the gateway (utils/phonePeEnv.js).
const pp = { ...base, PHONEPE_MERCHANT_ID: "m", PHONEPE_SALT_KEY: "s" };
for (const v of ["PRODUCTION", "PROD", "production", " Live "]) {
  r = checkSecurityConfig({ ...pp, PHONEPE_ENV: v });
  assert.deepEqual(r.warnings, [], `PHONEPE_ENV=${v} is a valid production setting`);
}
r = checkSecurityConfig({ ...pp, PHONEPE_ENV: "SANDBOX" });
assert.ok(r.warnings.some((w) => /sandbox/.test(w)), "explicit sandbox in production warns");
r = checkSecurityConfig({ ...pp, PHONEPE_ENV: "" });
assert.ok(r.warnings.some((w) => /PHONEPE_ENV is not set/.test(w) && /DISABLED/.test(w)), "blank in production disables + warns");
r = checkSecurityConfig({ ...pp, PHONEPE_ENV: "PRD" });
assert.ok(r.warnings.some((w) => /not recognised/.test(w) && /DISABLED/.test(w)), "typo disables + warns");
r = checkSecurityConfig({ NODE_ENV: "development", JWT_SECRET: strong });
assert.deepEqual(r.warnings, [], "dev without SMS/TZ is fine");
const out = JSON.stringify(checkSecurityConfig({ ...base, JWT_SECRET: "Zq9xKwVb" }));
assert.ok(!out.includes("Zq9xKwVb"), "never prints the secret");
// PhonePe V2 (opt-in) — V1 stays the default and a bare config adds no warnings.
r = checkSecurityConfig({ ...base, PHONEPE_API_VERSION: "V1" });
assert.deepEqual(r.warnings, [], "V1 explicitly selected: nothing to warn about");
r = checkSecurityConfig({ ...base, PHONEPE_API_VERSION: "V2" });
assert.ok(r.warnings.some((w) => /PHONEPE_CLIENT_ID [+] PHONEPE_CLIENT_SECRET not set/.test(w)));
assert.ok(r.warnings.some((w) => /PHONEPE_WEBHOOK_USERNAME [+] PHONEPE_WEBHOOK_PASSWORD not set/.test(w)));
r = checkSecurityConfig({ ...base, PHONEPE_API_VERSION: "V2", PHONEPE_CLIENT_ID: "id", PHONEPE_CLIENT_SECRET: "sec-do-not-print", PHONEPE_CLIENT_VERSION: "1",
  PHONEPE_WEBHOOK_USERNAME: "u", PHONEPE_WEBHOOK_PASSWORD: "a-long-random-password-1234" });
assert.deepEqual(r.warnings, [], "fully configured V2 passes");
r = checkSecurityConfig({ ...base, PHONEPE_API_VERSION: "V3" });
assert.ok(r.warnings.some((w) => /not recognised/.test(w)));
r = checkSecurityConfig({ ...base, PHONEPE_CLIENT_ID: "id" });
assert.ok(r.warnings.some((w) => /ignored; PhonePe V1/.test(w)), "V2 keys without V2 selected are called out");
assert.ok(!JSON.stringify(checkSecurityConfig({ ...base, PHONEPE_API_VERSION: "V2", PHONEPE_CLIENT_SECRET: "sec-do-not-print" })).includes("sec-do-not-print"), "never prints a value");

// V2 webhook credential hygiene (names only — values are never printed).
const v2full = { ...base, PHONEPE_API_VERSION: "V2", PHONEPE_CLIENT_ID: "id", PHONEPE_CLIENT_SECRET: "sec", PHONEPE_CLIENT_VERSION: "1" };
r = checkSecurityConfig({ ...v2full, PHONEPE_WEBHOOK_USERNAME: "same", PHONEPE_WEBHOOK_PASSWORD: "same" });
assert.ok(r.warnings.some((w) => /PHONEPE_WEBHOOK_PASSWORD is weak/.test(w)), "password equal to username is flagged");
r = checkSecurityConfig({ ...v2full, PHONEPE_WEBHOOK_USERNAME: "hooks", PHONEPE_WEBHOOK_PASSWORD: "short-pw" });
assert.ok(r.warnings.some((w) => /is weak/.test(w)), "a short password is flagged");
r = checkSecurityConfig({ ...v2full, PHONEPE_WEBHOOK_USERNAME: "hooks", PHONEPE_WEBHOOK_PASSWORD: "a-long-random-password-1234" });
assert.deepEqual(r.warnings, [], "a strong password and full V2 config → no warnings");
assert.ok(!JSON.stringify(checkSecurityConfig({ ...v2full, PHONEPE_WEBHOOK_USERNAME: "u", PHONEPE_WEBHOOK_PASSWORD: "pw-do-not-print" })).includes("pw-do-not-print"), "values never printed");
r = checkSecurityConfig({ ...base, PHONEPE_API_VERSION: "V2", PHONEPE_CLIENT_ID: "id", PHONEPE_CLIENT_SECRET: "sec", PHONEPE_WEBHOOK_USERNAME: "hooks", PHONEPE_WEBHOOK_PASSWORD: "a-long-random-password-1234" });
assert.ok(r.warnings.some((w) => /PHONEPE_CLIENT_VERSION is not set/.test(w)));

console.log("securityCheck: all tests passed");
