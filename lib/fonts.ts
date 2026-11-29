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

export const fontClassNames = `${spaceGrotesk.variable} ${cormorant.variable}`;
