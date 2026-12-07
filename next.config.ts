import type { NextConfig } from "next";
import { LEGACY_PRODUCTION_HOST, PRODUCTION_ORIGIN } from "./lib/production-origin";

const nextConfig: NextConfig = {
  // Sharp's addon loads libvips dynamically; automatic tracing can omit the
  // shared library even though local builds load it from node_modules.
  outputFileTracingIncludes: {
    "/api/chat": ["./node_modules/@img/sharp-*/**/*"],
    "/api/chat/messages/*/reference-photo": ["./node_modules/@img/sharp-*/**/*"],
    "/api/companion/explore/photo/*": ["./node_modules/@img/sharp-*/**/*"],
    "/api/explore/drafts/*": ["./node_modules/@img/sharp-*/**/*"],
    "/api/admin/explore/media": ["./node_modules/@img/sharp-*/**/*"],
  },
  allowedDevOrigins: process.env.NODE_ENV === "development"
    ? (process.env.DEV_ALLOWED_ORIGINS ?? "").split(",").map(origin => origin.trim()).filter(Boolean)
    : undefined,
  async redirects() {
    // The old Vercel address sends everyone to the one public address, same path and query.
    return [{
      source: "/:path*",
      has: [{ type: "host", value: LEGACY_PRODUCTION_HOST }],
      destination: `${PRODUCTION_ORIGIN}/:path*`,
      permanent: true,
    }];
  },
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
    }, {
      // Public, non-personal static files. Next serves public/ with max-age=0 by default.
      // Learning cards live in a content-hash folder, so a changed card gets a new URL.
      source: "/learning-cards/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }, {
      // Reviewed lesson visuals carry a version in their file name (-v1); a week is safe.
      source: "/explore-visuals/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
    }, {
      // App icons (after the /companion rule, so this later rule wins for Cache-Control).
      source: "/companion/icon-:size.png",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
    }];
  },
};

export default nextConfig;
