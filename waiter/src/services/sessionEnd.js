// services/sessionEnd.js — what happens when the server ends this login.
// ─────────────────────────────────────────────────────────────────────────────
// Framework-free on purpose (no imports): every dependency is passed in, so
// the same logic is unit-tested in plain Node for admin, waiter and kitchen
// (docs/performance-audit/benchmarks/session-ended.test.mjs). The three apps
// carry identical copies, like their api.js files.
//
// Triggers (wired in services/socketService.js and services/api.js):
//   • socket "auth:session_ended" — the server closed this login's live
//     connection (account deactivated, Offline-Edition PIN session revoked);
//   • socket "connect_error" whose message is an AUTH refusal (inactive
//     account, invalid/expired token, revoked session). Network drops, server
//     restarts and database hiccups are NOT auth refusals — an active session
//     keeps reconnecting as before;
//   • REST answers SESSION_EXPIRED / ACCOUNT_INACTIVE (unchanged rule).
// Effects, once: stop the socket (no reconnect loop with a dead token), clear
// the login and this login's saved offline data, show a clear message, and go
// to the login screen. The full page load there drops every in-memory cache;
// the message survives it via sessionStorage (showSessionNotice on login).
// ─────────────────────────────────────────────────────────────────────────────

export const SESSION_NOTICE_KEY = "zen:sessionNotice";

const MESSAGES = {
  ACCOUNT_INACTIVE: "Your account has been deactivated. Please contact your manager.",
  SESSION_EXPIRED: "Your session has expired. Please sign in again.",
};
const DEFAULT_MESSAGE = "Your session has ended. Please sign in again.";

export const sessionEndMessage = (reason, fallback) => MESSAGES[reason] || fallback || DEFAULT_MESSAGE;

// Socket handshake refusals that mean "this login is no longer valid"
// (server: sockets/socket.js io.use, services/localAuthService.js reasons).
const AUTH_FAILURE = /account inactive|user not found|invalid signature|jwt expired|jwt malformed|invalid token|jwt must be provided|\b(SESSION_[A-Z_]+|DEVICE_REVOKED|PIN_CHANGED|PIN_RESET|LOCKED_OUT|REPLACED_BY_NEW_LOGIN|LOGOUT)\b/i;

export const isAuthFailure = (message) => typeof message === "string" && AUTH_FAILURE.test(message);

export const reasonFromSocketError = (message = "") =>
  (/account inactive/i.test(message) ? "ACCOUNT_INACTIVE" : /jwt expired|SESSION_EXPIRED/i.test(message) ? "SESSION_EXPIRED" : null);

/**
 * @returns {(reason?: string, serverMessage?: string) => boolean} endSession —
 *   true the first time it acts, false afterwards / while already on the login page.
 */
export function createSessionEnder({
  storage, session, authKeys, clearSavedData, disconnect, notify, redirect,
  isOnLoginPage = () => false, loginPath = "/login", delayMs = 1200, schedule = setTimeout,
}) {
  let ending = false;
  return function endSession(reason, serverMessage) {
    if (ending || isOnLoginPage()) return false;
    ending = true;
    const message = sessionEndMessage(reason, serverMessage);
    try { disconnect?.(); } catch { /* socket already gone */ }
    for (const key of authKeys) { try { storage.removeItem(key); } catch { /* storage off */ } }
    try { clearSavedData?.(); } catch { /* IndexedDB off */ }
    try { session?.setItem(SESSION_NOTICE_KEY, message); } catch { /* storage off */ }
    try { notify?.(message); } catch { /* toast not mounted */ }
    schedule(() => redirect(loginPath), delayMs);
    return true;
  };
}

/** On the login screen: show (once) why the previous session ended. */
export function showSessionNotice({ session, notify }) {
  let message = null;
  try { message = session.getItem(SESSION_NOTICE_KEY); if (message) session.removeItem(SESSION_NOTICE_KEY); } catch { /* storage off */ }
  if (message) notify(message);
  return message;
}
