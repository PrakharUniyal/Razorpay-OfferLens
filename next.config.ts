import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false, // The dev badge would cover the sandbox bar in recordings.
  turbopack: { root: process.cwd() },
};

export default nextConfig;
