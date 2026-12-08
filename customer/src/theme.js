// src/theme.js — colours, radii and shadows live as CSS custom properties in
// index.css (the "Warm Ivory & Terracotta" / "Charcoal-Espresso & Saffron
// Gold" design system); this file only keeps the localStorage keys the
// hooks/services share, plus the light / dark / system switch.

export const STORAGE = {
  cartOrderType: "sohoj_orderType",
  customerToken: "customerToken",
  customerUser:  "customerUser",
  tableCtx:      "sohoj_table_ctx", // { tableNo, tableToken, label }
  favorites:     "sohoj_favorites_v1",
  // "1" once the customer has opted into offer push notifications — lets
  // App.jsx silently refresh a rotated FCM token on future visits without
  // asking them to retoggle it (see services/notificationService.js).
  pushOptIn:     "sohoj_push_opt_in",
  // "light" | "dark" | "system" — read before first paint by the inline
  // script in index.html (keep the two in sync). Nothing stored = light.
  theme:         "sohoj_theme",
};

// Browser-chrome colour per resolved theme (matches --bg-page in index.css).
const THEME_COLOR = { light: "#FAF5EE", dark: "#120E0C" };
const DARK_QUERY = "(prefers-color-scheme: dark)";

const systemPrefersDark = () => {
  try { return window.matchMedia(DARK_QUERY).matches; } catch { return false; }
};

/** The customer's choice: "light" | "dark" | "system". */
export const getTheme = () => {
  try {
    const t = localStorage.getItem(STORAGE.theme);
    return t === "dark" || t === "system" ? t : "light";
  } catch { return "light"; }
};

/** What is actually on screen right now: "light" | "dark". */
export const resolveTheme = (t = getTheme()) =>
  t === "system" ? (systemPrefersDark() ? "dark" : "light") : t;

/** Paint a resolved theme. Both hooks are set: `data-theme` (what index.css
 * has always keyed on) and the `.dark` class (the conventional dark-mode
 * selector), so either form works in new styles. */
const apply = (resolved) => {
  const root = document.documentElement;
  if (resolved === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
  root.classList.toggle("dark", resolved === "dark");
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COLOR[resolved]);
};

export const THEME_CHANGED = "sohoj:theme-changed";

export const setTheme = (t) => {
  try { localStorage.setItem(STORAGE.theme, t); } catch { /* private mode — theme just won't persist */ }
  apply(resolveTheme(t));
  window.dispatchEvent(new Event(THEME_CHANGED));
};

/** Called once at start-up: re-applies the saved theme and, in "system"
 * mode, follows the phone switching between light and dark. */
export const initTheme = () => {
  apply(resolveTheme());
  try {
    window.matchMedia(DARK_QUERY).addEventListener("change", () => {
      if (getTheme() === "system") { apply(resolveTheme("system")); window.dispatchEvent(new Event(THEME_CHANGED)); }
    });
  } catch { /* very old browser — system mode just won't live-update */ }
};
