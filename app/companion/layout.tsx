import type { Metadata, Viewport } from "next";
import ParentTheme from "@/app/ui/parent-theme";

export const metadata: Metadata = {
  title: "Care Companion",
  description: "Your Care Companion. Connect using your caregiver's pairing link and PIN.",
  manifest: "/companion/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Care Companion", statusBarStyle: "default" },
  icons: { apple: [{ url: "/companion/icon-180.png", sizes: "180x180", type: "image/png" }] },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f1f1f1",
};

export default function CompanionLayout({ children }: { children: React.ReactNode }) {
  return <ParentTheme>{children}</ParentTheme>;
}
