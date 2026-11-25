import { Layout, LayoutContent } from "@astryxdesign/core/Layout";

/** Content frame for administration pages: one readable column, with page padding, inside the shell. */
export default function AdminPage({ children }: { children: React.ReactNode }) {
  return <Layout height="auto" contentWidth={1100} content={<LayoutContent isScrollable={false} padding={6}>{children}</LayoutContent>} />;
}
