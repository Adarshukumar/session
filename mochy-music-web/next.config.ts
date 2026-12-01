import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Arena previews are proxied through per-sandbox e2b.app hosts.
  allowedDevOrigins: ["127.0.0.1", "**.e2b.app"],
};

export default nextConfig;
