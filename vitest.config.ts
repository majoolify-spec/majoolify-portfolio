import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": resolve(__dirname),
      // Next.js handles this marker itself; the tests run on the server side.
      "server-only": resolve(__dirname, "node_modules/next/dist/compiled/server-only/empty.js"),
    },
  },
});
