import { Cormorant_Garamond, IBM_Plex_Sans_Arabic, Space_Grotesk } from "next/font/google";

// Shared by the public site's and the admin's root layouts.
// Self-hosted at build time as Latin-subset WOFF2. The TTFs in public/fonts are only for the image scripts.
const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "optional",
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  weight: ["500", "700"],
  subsets: ["latin"],
  display: "optional",
});

// Space Grotesk and Cormorant have no Arabic glyphs; Arabic pages swap both for this face (see globals.css).
// Not preloaded, so the other languages never download it.
const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  weight: ["400", "500", "700"],
  subsets: ["arabic"],
  // "optional": a late swap from the system Arabic face moved the whole page on first load.
  display: "optional",
  preload: false,
});

export const fontClassNames = `${spaceGrotesk.variable} ${cormorant.variable} ${plexArabic.variable}`;
