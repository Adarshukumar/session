import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: { MOCHY_BUILD_REVISION: process.env.VERCEL_GIT_COMMIT_SHA ?? "" },
  serverExternalPackages: ["@ffprobe-installer/ffprobe", "youtubei.js"],
  // Arena previews are proxied through per-sandbox e2b.app hosts.
  allowedDevOrigins: ["127.0.0.1", "**.e2b.app"],
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.youtube.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob:; connect-src 'self' https://www.youtube.com https://www.youtube-nocookie.com; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-src https://www.youtube.com https://www.youtube-nocookie.com; frame-ancestors 'none'" },
      ],
    }];
  },
};

export default nextConfig;
