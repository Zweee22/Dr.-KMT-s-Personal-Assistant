import { Fragment, type ReactNode } from "react";

// A small, safe presentation subset. React escapes all text: no HTML injection,
// arbitrary image loading, or dependency is required to display model replies.
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\*[^*\n]+\*|\[[^\]\n]+\]\([^\s)]+\))/g).map((part, index) => {
    if (/^(\*\*|__)/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    if (part.startsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return /^https?:\/\//i.test(link[2]) ? <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a> : <Fragment key={index}>{link[1]}</Fragment>;
    return <Fragment key={index}>{part}</Fragment>;
  });
}
export default function LearningReply({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n"), blocks: ReactNode[] = [];
  for (let index = 0; index < lines.length;) {
    const line = lines[index].trim();
    if (!line || /^[-*_]{3,}$/.test(line)) { index++; continue; }
    if (/^#{1,6}\s/.test(line)) { blocks.push(<h3 key={index}>{inline(line.replace(/^#{1,6}\s+/, ""))}</h3>); index++; continue; }
    const marker = line.match(/^(?:([-*+•])\s+|(\d+)[.)]\s+)(.*)$/);
    if (marker) {
      const ordered = Boolean(marker[2]), start = index, items: ReactNode[] = [];
      while (index < lines.length) {
        const next = lines[index].trim().match(/^(?:([-*+•])\s+|(\d+)[.)]\s+)(.*)$/);
        if (!next || Boolean(next[2]) !== ordered) break;
        items.push(<li key={index}>{inline(next[3])}</li>); index++;
      }
      blocks.push(ordered ? <ol key={start} start={Number(marker[2])}>{items}</ol> : <ul key={start}>{items}</ul>); continue;
    }
    const start = index, paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !/^(?:#{1,6}\s|[-*+•]\s|\d+[.)]\s)/.test(lines[index].trim())) { paragraph.push(lines[index].trim()); index++; }
    blocks.push(<p key={start}>{inline(paragraph.join(" "))}</p>);
  }
  return <div className="learning-reply">{blocks}</div>;
}
