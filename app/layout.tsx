import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Noto_Sans_Myanmar } from "next/font/google";
import "./globals.css";

// Atkinson Hyperlegible is designed for readers with low vision (clear 1/l/I, open shapes).
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  // Next has no fallback metrics for this newer family; use a close system fallback instead of guessing.
  adjustFontFallback: false,
  fallback: ["Arial", "system-ui", "sans-serif"],
});

// Burmese text falls through to this font (Atkinson has no Myanmar letters). Not preloaded:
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
  themeColor: "#f7f1e6",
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
      className={`${atkinson.variable} ${myanmar.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
