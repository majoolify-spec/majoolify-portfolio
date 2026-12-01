// The Majoolify "product window" mark on a 100x100 grid.
// scripts/generate-brand-assets.py draws the same geometry for the icons and share images; keep them in sync.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`brand-mark ${className ?? ""}`} aria-hidden focusable="false">
      <rect width="100" height="100" rx="20" fill="#141414" />
      <rect x="8" y="26" width="84" height="66" rx="12" fill="#ffffff" />
      <circle cx="18" cy="14" r="5" fill="#e5481c" />
      <circle cx="32" cy="14" r="5" fill="#5c5a55" />
      <circle cx="46" cy="14" r="5" fill="#5c5a55" />
      <polygon
        points="18,80 18,38 27,38 36,50 45,38 54,38 54,80 45,80 45,54 36,66 27,54 27,80"
        fill="#141414"
      />
      <rect x="62" y="40" width="22" height="5" rx="2.5" fill="#141414" />
      <rect x="62" y="50" width="16" height="5" rx="2.5" fill="#c9c4b8" />
      <rect x="62" y="60" width="19" height="5" rx="2.5" fill="#c9c4b8" />
      <rect x="62" y="70" width="22" height="10" rx="5" fill="#e5481c" />
    </svg>
  );
}
