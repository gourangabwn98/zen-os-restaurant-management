import { useEffect, useState } from "react";
import { getTheme, resolveTheme, setTheme, THEME_CHANGED } from "../theme.js";

/** Shared light / dark / system state. Every user (header toggle, Profile →
 * Appearance) stays in sync through the THEME_CHANGED event from theme.js. */
export function useTheme() {
  const read = () => ({ choice: getTheme(), resolved: resolveTheme() });
  const [state, setState] = useState(read);

  useEffect(() => {
    const sync = () => setState(read());
    window.addEventListener(THEME_CHANGED, sync);
    return () => window.removeEventListener(THEME_CHANGED, sync);
  }, []);

  return {
    ...state,
    set: setTheme,
    // One-tap header toggle: flip what's on screen (leaves "system" mode).
    toggle: () => setTheme(state.resolved === "dark" ? "light" : "dark"),
  };
}
