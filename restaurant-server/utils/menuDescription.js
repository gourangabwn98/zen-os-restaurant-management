// utils/menuDescription.js
// ─────────────────────────────────────────────────────────────────────────────
// Optional MenuItem.description — the short line customers see under a dish's
// name. Validated on every menu write (create, edit, import); not enforced by
// a schema maxlength, so an older, longer description never blocks an
// unrelated save (e.g. switching the item off).
// ─────────────────────────────────────────────────────────────────────────────

export const DESCRIPTION_MAX = 300;

const httpError = (msg, statusCode = 400) => Object.assign(new Error(msg), { statusCode });

/**
 * undefined → undefined (field not sent: leave it as it is).
 * null / "" → "" (clears it).
 * Text → line breaks kept (the customer menu shows two-line descriptions such
 * as "Discover X from our Y selection.\nA tempting choice…"); within each line
 * control characters are removed and whitespace collapsed; blank lines are
 * dropped. More than DESCRIPTION_MAX characters is a 400 (never silently cut
 * on a manual edit).
 */
export const normalizeDescription = (value) => {
  if (value === undefined) return undefined;
  if (value === null) return "";
  if (typeof value !== "string") throw httpError("Description must be text");
  const v = value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    // eslint-disable-next-line no-control-regex
    .map((line) => line.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
  if (v.length > DESCRIPTION_MAX) {
    throw httpError(`Description can be at most ${DESCRIPTION_MAX} characters (it has ${v.length})`);
  }
  return v;
};
