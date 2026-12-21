import type { NextConfig } from "next";

// Case studies that were merged into the launched products keep their old URLs working.
const retiredCaseStudies: Record<string, string> = {
  "wish-invitation-webpage": "wishfora",
  "dynamic-prompt-creation-app": "promptvar",
  "dynamic-prompt-studio": "promptvar",
  "website-screenshot-tool": "viewportkit",
  "website-screenshot-tool-expectation-alignment": "viewportkit",
};

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  async headers() {
    // The private dashboard: never indexed, never framed, never kept in a cache.
    return ["/command-center", "/api/command-center/:path*"].map((source) => ({
      source,
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Cache-Control", value: "private, no-store" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    }));
  },
  async redirects() {
    return [
      // There is no root page: each locale has its own root layout with the right <html lang>.
      { source: "/", destination: "/en", permanent: false },
      // A broken outside link sent Google to "/&" (404 in Search Console, Dec 2026).
      { source: "/&", destination: "/en", permanent: true },
      ...Object.entries(retiredCaseStudies).map(([from, to]) => ({
        source: `/:locale(en|fr|ar|es|de|it)/work/${from}`,
        destination: `/:locale/work/${to}`,
        permanent: true,
      })),
    ];
  },
};

export default nextConfig;
