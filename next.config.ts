import type { NextConfig } from "next";

import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  // Keep production builds from replacing the running dev server's manifests.
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    // Otherwise a package-lock.json in a parent folder makes that folder the root.
    turbopack: { root: __dirname },
    // Pasted diagrams and Markdown must not contact other sites. Only pictures and media are restricted.
    // Review before adding ads: AdSense supports only a strict, nonce-based policy.
    headers: async () => [{
      source: "/:path*",
      headers: [{
        key: "Content-Security-Policy",
        value: "img-src 'self' data: blob: https://www.googletagmanager.com https://*.google-analytics.com; media-src 'self' data: blob:",
      }],
    }],
  };
}
