import type { MetadataRoute } from "next";

// Parent-only metadata: no session, profile, pairing identifier, or cached chat.
const manifest: MetadataRoute.Manifest = {
  id: "/companion",
  name: "Care Companion",
  short_name: "Care Companion",
  start_url: "/companion",
  scope: "/companion",
  display: "standalone",
  background_color: "#f7f1e6",
  theme_color: "#254b3d",
  icons: [
    { src: "/companion/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/companion/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  ],
};

export function GET() {
  return Response.json(manifest, {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
