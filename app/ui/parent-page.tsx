import { Heading } from "@astryxdesign/core/Heading";
import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";

/**
 * Full-screen frame for a parent page (tablet or phone): a fixed title bar and one scrolling,
 * thumb-friendly content column. Used inside the large parent theme.
 */
export default function ParentPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Layout
      contentWidth={720}
      header={<LayoutHeader role="banner" hasDivider padding={4}><Heading level={1}>{title}</Heading></LayoutHeader>}
      content={<LayoutContent role="main" padding={4}>{children}</LayoutContent>}
    />
  );
}
