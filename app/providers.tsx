"use client";

import Link from "next/link";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { themes, defaultThemeSlug, themeModes } from "../astryx-themes";

/** App-wide Astryx setup: the care-neutral theme, and Next.js client routing for every Astryx link. */
export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode={themeModes[defaultThemeSlug] ?? "light"}>
      <LinkProvider component={Link}>{children}</LinkProvider>
    </Theme>
  );
}
