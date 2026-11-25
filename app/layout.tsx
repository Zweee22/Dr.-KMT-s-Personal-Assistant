import type { Metadata, Viewport } from "next";
import { Noto_Sans_Myanmar } from "next/font/google";
import "./layers.css"; // first: declares the cascade-layer order
import "./globals.css";
import Providers from "./providers";

// Burmese text falls through to this font (Figtree has no Myanmar letters). Not preloaded:
// browsers only fetch it when Myanmar characters appear on the page.
const myanmar = Noto_Sans_Myanmar({
  variable: "--font-myanmar",
  subsets: ["myanmar"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Care Companion",
  description: "Care Companion helps older adults learn everyday digital skills, with support from their caregivers.",
};

export const viewport: Viewport = {
  themeColor: "#f1f1f1", // Neutral page background (--color-background-body)
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${myanmar.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
