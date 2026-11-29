import type { MetadataRoute } from "next";
import { getSiteSettings } from "../lib/content";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const site = await getSiteSettings();

  return {
    name: `${site.brand.name}: ${site.brand.founder}'s product studio`,
    short_name: site.brand.name,
    description: site.seo.defaultDescription,
    start_url: "/en",
    scope: "/",
    display: "browser",
    background_color: "#f3f1ec",
    theme_color: "#f3f1ec",
    lang: "en",
    categories: ["business", "design", "developer"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
