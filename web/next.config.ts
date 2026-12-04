/**
 * Next.js configuration for the web app.
 *
 * The important behavior here is the production alias table: development-only
 * modules (the JSON store and the local sign-in panel) are swapped for tiny
 * no-op stubs in production bundles so they cannot be reached in a deployment.
 */
import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/security-headers";

/**
 * Turbopack resolve aliases applied only to production builds.
 *
 * Keeping these as build-time aliases (rather than runtime checks) guarantees
 * the dev-only modules and their dependencies are not shipped.
 */
const productionOnlyAliases: Record<string, string> =
  process.env.NODE_ENV === "production"
    ? {
        "@/lib/db-local": "./src/lib/db-local.prod.ts",
        "@/components/dev-login-panel": "./src/components/dev-login-panel.prod.tsx",
      }
    : {};

/** The validated Next.js configuration object. */
const nextConfig: NextConfig = {
  // Do not advertise the framework in responses.
  poweredByHeader: false,
  // Authentication and the database are request-time concerns for this build.
  // Cache Components can be adopted route-by-route once the data layer changes again.
  cacheComponents: false,
  partialPrefetching: false,
  experimental: {
    // Records that this checkout was updated for a security advisory.
    agentUpgrade: "security",
  },
  // The MongoDB driver ships optional native bindings; keep it out of the bundle.
  serverExternalPackages: ["mongodb"],
  // Railway may build from the repository root, where the prototype's install
  // leaves a second lockfile. Pin tracing to this app directory.
  outputFileTracingRoot: process.cwd(),
  turbopack: {
    resolveAlias: productionOnlyAliases,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: Object.entries(SECURITY_HEADERS).map(([key, value]) => ({
          key,
          value,
        })),
      },
    ];
  },
};

export default nextConfig;
