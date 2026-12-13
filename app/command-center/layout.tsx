import type { Metadata, Viewport } from "next";
import { fontClassNames } from "../../lib/fonts";
import "./command-center.css";

// A private page with its own root layout, apart from the public site's and the admin's.
export const metadata: Metadata = {
  title: "Command center",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f2" },
    { media: "(prefers-color-scheme: dark)", color: "#111216" },
  ],
};

export default function CommandCenterLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontClassNames}>
      <body>{children}</body>
    </html>
  );
}
