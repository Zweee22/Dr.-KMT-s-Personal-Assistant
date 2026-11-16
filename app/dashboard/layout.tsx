import type { Metadata } from "next";

export const metadata: Metadata = {
  manifest: "/dashboard/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Caregiver", statusBarStyle: "default" },
};

export default function CaregiverDashboardLayout({children}:{children:React.ReactNode}) {
 return <div className="light-app-shell">{children}</div>;
}
