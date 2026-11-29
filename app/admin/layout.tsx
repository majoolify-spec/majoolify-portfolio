import type { Metadata } from "next";
import { fontClassNames } from "../../lib/fonts";
import { siteViewport } from "../../lib/site-metadata";
import "../globals.css";

// The admin has its own root layout; the public site's lives in app/[locale]/layout.tsx.
export const viewport = siteViewport;

export const metadata: Metadata = {
  title: {
    default: "Admin",
    template: "%s | Majoolify admin",
  },
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fontClassNames} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
