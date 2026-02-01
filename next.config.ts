import type { NextConfig } from "next";
import withPWAInit from "next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development", // Disable in dev to avoid caching issues
});

const nextConfig: NextConfig = {
  reactCompiler: true,
  turbopack: {}, // Tell Next.js we're aware of webpack config (from next-pwa)
};

export default withPWA(nextConfig);
