import type { NextConfig } from "next";
import { securityHeaders } from "@startups/platform/security-headers";

const nextConfig: NextConfig = {
  // The app is almost entirely per-user and dynamic, so Cache Components is off:
  // every authenticated page renders at request time.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async headers() {
    return securityHeaders({ frameablePrefix: "embed" });
  },
};

export default nextConfig;
