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
    // Global first: for the same header key, a later matching rule wins, so the
    // stricter /companion rule below keeps `Referrer-Policy: no-referrer`.
    return [{
      source: "/:path*",
      headers: [
        // No page may be framed by another site (clickjacking protection).
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ],
    }, {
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
