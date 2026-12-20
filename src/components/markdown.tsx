import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Minimal, safe Markdown for news posts: ## and ### headings, paragraphs, "- " lists,
 * **bold** and [links](https://...). Everything else is shown as plain text.
 */
export function Markdown({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return (
    <div className="flex flex-col gap-4 leading-relaxed text-soft">
      {blocks.map((block, i) => {
        const b = block.trim();
        if (!b) return null;
        if (b.startsWith("### ")) return <h3 key={i} className="mt-2 font-display text-xl font-bold text-text">{inline(b.slice(4))}</h3>;
        if (b.startsWith("## ")) return <h2 key={i} className="mt-4 font-display text-2xl font-bold text-text">{inline(b.slice(3))}</h2>;
        const lines = b.split("\n");
        if (lines.every((l) => /^[-*] /.test(l.trim()))) {
          return (
            <ul key={i} className="ml-5 flex list-disc flex-col gap-1.5">
              {lines.map((l, j) => <li key={j}>{inline(l.trim().slice(2))}</li>)}
            </ul>
          );
        }
        return <p key={i}>{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l)}</span>)}</p>;
      })}
    </div>
  );
}

function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1] !== undefined) out.push(<strong key={k++} className="font-semibold text-text">{m[1]}</strong>);
    else if (m[3].startsWith("/")) out.push(<Link key={k++} href={m[3]} className="text-gold underline">{m[2]}</Link>);
    else out.push(<a key={k++} href={m[3]} target="_blank" rel="noopener noreferrer nofollow" className="text-gold underline">{m[2]}</a>);
    last = re.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
