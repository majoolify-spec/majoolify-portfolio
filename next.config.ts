import type { NextConfig } from "next";

// Case studies that were merged into the launched products keep their old URLs working.
const retiredCaseStudies: Record<string, string> = {
  "wish-invitation-webpage": "wishfora",
  "dynamic-prompt-creation-app": "promptvar",
  "dynamic-prompt-studio": "promptvar",
  "website-screenshot-tool": "viewportkit",
  "website-screenshot-tool-expectation-alignment": "viewportkit",
};

// Removed case studies send visitors to the work page in their language.
const removedCaseStudies = ["ai-frontend-testing-platform", "strategy-game-design"];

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
    // Every page: no framing by other sites, no plugins, and only the origin is sent as referrer.
    // The policy has no script rules, so analytics and inline scripts keep working.
    const everyPage = {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    };
    // The private dashboard: never indexed, never framed, never kept in a cache.
    // Listed after everyPage, so these values win where both set the same header.
    const dashboard = ["/command-center", "/api/command-center/:path*"].map((source) => ({
      source,
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Cache-Control", value: "private, no-store" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    }));
    return [everyPage, ...dashboard];
  },
  async redirects() {
    return [
      // There is no root page: each locale has its own root layout with the right <html lang>.
      { source: "/", destination: "/en", permanent: false },
      // A broken outside link sent Google to "/&" (404 in Search Console, Dec 2026).
      { source: "/&", destination: "/en", permanent: true },
      ...removedCaseStudies.map((slug) => ({
        source: `/:locale(en|fr|ar|es|de|it)/work/${slug}`,
        destination: "/:locale/work",
        permanent: true,
      })),
      ...Object.entries(retiredCaseStudies).map(([from, to]) => ({
        source: `/:locale(en|fr|ar|es|de|it)/work/${from}`,
        destination: `/:locale/work/${to}`,
        permanent: true,
      })),
    ];
  },
};

export default nextConfig;
