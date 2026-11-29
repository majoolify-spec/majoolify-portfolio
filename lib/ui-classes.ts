const BUTTON_BASE =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-strong)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]";

const BUTTON_DISABLED = "disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none";

export const BUTTON_PRIMARY =
  `${BUTTON_BASE} on-ink border border-transparent bg-[var(--foreground)] hover:bg-[var(--accent-strong)]`;

export const BUTTON_PRIMARY_DISABLED = `${BUTTON_PRIMARY} ${BUTTON_DISABLED} disabled:hover:bg-[var(--foreground)]`;

export const BUTTON_SECONDARY =
  `${BUTTON_BASE} border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--border-strong)]`;

export const BUTTON_ACCENT =
  `${BUTTON_BASE} border border-[var(--border)] bg-[var(--surface)] text-[var(--accent-strong)] hover:border-[var(--accent-strong)]`;

export const PANEL_STANDARD = "glass-panel min-w-0 rounded-[1.25rem] p-6";

export const PANEL_SPACIOUS = "glass-panel min-w-0 rounded-[1.5rem] p-6 md:p-8";
