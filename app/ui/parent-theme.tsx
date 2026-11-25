"use client";

import { Theme } from "@astryxdesign/core/theme";
import { themes } from "../../astryx-themes";

/** Larger type and 48px controls for every parent (older adult) screen. */
export default function ParentTheme({ children }: { children: React.ReactNode }) {
  return <Theme theme={themes["care-large"]} mode="light">{children}</Theme>;
}
