import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Sharp's addon loads libvips dynamically; automatic tracing can omit the
  // shared library even though local builds load it from node_modules.
  outputFileTracingIncludes: {
    "/api/chat": ["./node_modules/@img/sharp-*/**/*"],
    "/api/chat/messages/*/reference-photo": ["./node_modules/@img/sharp-*/**/*"],
  },
  allowedDevOrigins: process.env.NODE_ENV === "development"
    ? (process.env.DEV_ALLOWED_ORIGINS ?? "").split(",").map(origin => origin.trim()).filter(Boolean)
    : undefined,
  async headers() {
    return [{
      source: "/companion/:path*",
      headers: [
        { key: "Cache-Control", value: "no-store" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }];
  },
};

export default nextConfig;
