export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "majoolify.theme";

/** Browser chrome colour per scheme; keep in sync with --background in app/globals.css. */
export const THEME_COLORS: Record<Theme, string> = {
  light: "#f3f1ec",
  dark: "#121110",
};

/**
 * Runs in <head> before first paint so the page never flashes the wrong theme.
 * A stored choice wins; otherwise the operating system preference decides.
 */
export const themeInitScript = `(function(){try{var s=localStorage.getItem("${THEME_STORAGE_KEY}");var t=s==="light"||s==="dark"?s:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){}})();`;
