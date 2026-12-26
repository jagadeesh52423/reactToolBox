import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Stops `next dev` from creating AGENTS.md. The second also turns off the reminders about security upgrades.
  agentRules: false,
  experimental: { agentUpgrade: false },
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

export default nextConfig;
