import type { MetadataRoute } from "next";

// Caregiver dashboard web-app manifest: lets iPhone caregivers add the dashboard to the Home
// Screen, which iOS requires before it allows push notifications. No personal data.
const manifest: MetadataRoute.Manifest = {
  id: "/dashboard",
  name: "Care Companion — Caregiver",
  short_name: "Caregiver",
  start_url: "/dashboard",
  scope: "/dashboard",
  display: "standalone",
  background_color: "#ffffff",
  theme_color: "#254b3d",
  icons: [
    { src: "/companion/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/companion/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  ],
};

export function GET() {
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}
