import { IBM_Plex_Sans_Arabic } from "next/font/google";
import localFont from "next/font/local";

// Shared by the public site's and the admin's root layouts.
export const spaceGrotesk = localFont({
  variable: "--font-space-grotesk",
  display: "optional",
  src: [
    { path: "../public/fonts/space-grotesk-400.ttf", weight: "400", style: "normal" },
    { path: "../public/fonts/space-grotesk-500.ttf", weight: "500", style: "normal" },
    { path: "../public/fonts/space-grotesk-700.ttf", weight: "700", style: "normal" },
  ],
});

export const cormorant = localFont({
  variable: "--font-cormorant",
  display: "optional",
  src: [
    { path: "../public/fonts/cormorant-garamond-500.ttf", weight: "500", style: "normal" },
    { path: "../public/fonts/cormorant-garamond-700.ttf", weight: "700", style: "normal" },
  ],
});

// Space Grotesk and Cormorant have no Arabic glyphs; Arabic pages swap both for this face (see globals.css).
// Not preloaded, so the other languages never download it.
export const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  weight: ["400", "500", "700"],
  subsets: ["arabic"],
  display: "swap",
  preload: false,
});

export const fontClassNames = `${spaceGrotesk.variable} ${cormorant.variable} ${plexArabic.variable}`;
