import { Fragment, type ReactNode } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

// A small, safe presentation subset. React escapes all text: no HTML injection,
// arbitrary image loading, or dependency is required to display model replies.
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\*[^*\n]+\*|\[[^\]\n]+\]\([^\s)]+\))/g).map((part, index) => {
    if (/^(\*\*|__)/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    if (part.startsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return /^https?:\/\//i.test(link[2]) ? <Link key={index} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</Link> : <Fragment key={index}>{link[1]}</Fragment>;
    return <Fragment key={index}>{part}</Fragment>;
  });
}
export default function LearningReply({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n"), blocks: ReactNode[] = [];
  for (let index = 0; index < lines.length;) {
    const line = lines[index].trim();
    if (!line || /^[-*_]{3,}$/.test(line)) { index++; continue; }
    if (/^#{1,6}\s/.test(line)) { blocks.push(<Heading key={index} level={3}>{inline(line.replace(/^#{1,6}\s+/, ""))}</Heading>); index++; continue; }
    const marker = line.match(/^(?:([-*+•])\s+|(\d+)[.)]\s+)(.*)$/);
    if (marker) {
      const ordered = Boolean(marker[2]), start = index, items: ReactNode[] = [];
      while (index < lines.length) {
        const next = lines[index].trim().match(/^(?:([-*+•])\s+|(\d+)[.)]\s+)(.*)$/);
        if (!next || Boolean(next[2]) !== ordered) break;
        items.push(<ListItem key={index} label={<Text>{inline(next[3])}</Text>} />); index++;
      }
      blocks.push(<List key={start} listStyle={ordered ? "decimal" : "disc"} start={ordered ? Number(marker[2]) : undefined} density="compact">{items}</List>); continue;
    }
    const start = index, paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !/^(?:#{1,6}\s|[-*+•]\s|\d+[.)]\s)/.test(lines[index].trim())) { paragraph.push(lines[index].trim()); index++; }
    blocks.push(<Text as="p" key={start}>{inline(paragraph.join(" "))}</Text>);
  }
  return <VStack gap={3}>{blocks}</VStack>;
}
