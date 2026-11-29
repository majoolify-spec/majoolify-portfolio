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
  async redirects() {
    return Object.entries(retiredCaseStudies).map(([from, to]) => ({
      source: `/:locale(en|fr)/work/${from}`,
      destination: `/:locale/work/${to}`,
      permanent: true,
    }));
  },
};

export default nextConfig;
