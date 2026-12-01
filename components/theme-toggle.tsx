"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import type { Locale } from "../lib/locale";
import { THEME_COLORS, THEME_STORAGE_KEY, type Theme } from "../lib/theme";

const labels: Record<Locale, Record<Theme, string>> = {
  en: { light: "Switch to dark mode", dark: "Switch to light mode" },
  fr: { light: "Passer en mode sombre", dark: "Passer en mode clair" },
};

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  // The viewport meta follows the system scheme; point it at the chosen theme instead.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = THEME_COLORS[theme];
  });
}

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Light/dark switch. Both icons render on the server and CSS shows the one for the
 * theme the head script picked, so the button is right before hydration.
 */
export function ThemeToggle({ locale }: { locale: Locale }) {
  useEffect(() => {
    // With no saved choice, keep following the operating system.
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      if (!storedTheme()) applyTheme(media.matches ? "dark" : "light");
    };
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, []);

  const toggle = () => {
    const next: Theme = currentTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-strong)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
    >
      <span className="theme-only-light inline-flex" title={labels[locale].light}>
        <Moon className="h-4 w-4" aria-hidden />
        <span className="sr-only">{labels[locale].light}</span>
      </span>
      <span className="theme-only-dark inline-flex" title={labels[locale].dark}>
        <Sun className="h-4 w-4" aria-hidden />
        <span className="sr-only">{labels[locale].dark}</span>
      </span>
    </button>
  );
}
