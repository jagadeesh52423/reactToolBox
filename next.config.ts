import type { NextConfig } from "next";

import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  // Keep production builds from replacing the running dev server's manifests.
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    // Otherwise a package-lock.json in a parent folder makes that folder the root.
    turbopack: { root: __dirname },
  };
}
