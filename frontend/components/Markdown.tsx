"use client";

import React from "react";

/**
 * A small, dependency-free Markdown renderer tuned for AI output:
 * fenced code blocks (```), inline `code`, **bold**, *italic*, headings,
 * and bullet/numbered lists. This turns the model's raw text — which used to
 * show literal ** and one-line SQL — into readable, formatted content.
 */
type Block =
  | { type: "code"; lang: string; content: string }
  | { type: "text"; content: string };

function parseBlocks(src: string): Block[] {
  const blocks: Block[] = [];
  const fence = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = fence.exec(src)) !== null) {
    if (m.index > last) {
      blocks.push({ type: "text", content: src.slice(last, m.index) });
    }
    blocks.push({
      type: "code",
      lang: m[1] || "",
      content: m[2].replace(/\n$/, ""),
    });
    last = fence.lastIndex;
  }
  if (last < src.length) {
    blocks.push({ type: "text", content: src.slice(last) });
  }
  return blocks;
}

function emphasize(text: string, key: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  text.split(/(\*\*[^*]+\*\*)/g).forEach((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      out.push(
        <strong key={`${key}b${i}`} className="font-600 text-text">
          {part.slice(2, -2)}
        </strong>
      );
      return;
    }
    part.split(/(\*[^*]+\*)/g).forEach((seg, j) => {
      if (seg.startsWith("*") && seg.endsWith("*") && seg.length >= 2) {
        out.push(<em key={`${key}i${i}_${j}`}>{seg.slice(1, -1)}</em>);
      } else if (seg) {
        out.push(<React.Fragment key={`${key}t${i}_${j}`}>{seg}</React.Fragment>);
      }
    });
  });
  return out;
}

function inline(text: string): React.ReactNode[] {
  return text.split(/(`[^`]+`)/g).flatMap((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return [
        <code
          key={`code${idx}`}
          className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em] text-brand"
        >
          {part.slice(1, -1)}
        </code>,
      ];
    }
    return emphasize(part, `e${idx}`);
  });
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  return (
    <div className="my-2.5">
      {lang && (
        <div className="mb-1 text-[10px] uppercase tracking-wider text-faint">
          {lang}
        </div>
      )}
      <pre className="overflow-x-auto rounded-lg border border-line bg-ink p-3">
        <code className="whitespace-pre font-mono text-xs leading-relaxed text-text/90">
          {code}
        </code>
      </pre>
    </div>
  );
}

function TextBlock({ text }: { text: string }) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) {
      const joined = para.join(" ").trim();
      if (joined) {
        elements.push(
          <p key={`p${elements.length}`} className="my-1.5 leading-relaxed">
            {inline(joined)}
          </p>
        );
      }
      para = [];
    }
  };

  let i = 0;
  while (i < lines.length) {
    const t = lines[i].trim();

    if (t === "") {
      flushPara();
      i++;
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(t);
    if (heading) {
      flushPara();
      const level = heading[1].length;
      const cls =
        level <= 2
          ? "mt-3 mb-1 text-base font-600 text-text"
          : "mt-2 mb-1 text-sm font-600 text-text";
      elements.push(
        <div key={`h${elements.length}`} className={cls}>
          {inline(heading[2])}
        </div>
      );
      i++;
      continue;
    }

    if (/^[-*]\s+/.test(t)) {
      flushPara();
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      elements.push(
        <ul key={`ul${elements.length}`} className="my-1.5 list-disc space-y-1 pl-5">
          {items.map((it, k) => (
            <li key={k} className="leading-relaxed">
              {inline(it)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(t)) {
      flushPara();
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      elements.push(
        <ol
          key={`ol${elements.length}`}
          className="my-1.5 list-decimal space-y-1 pl-5"
        >
          {items.map((it, k) => (
            <li key={k} className="leading-relaxed">
              {inline(it)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    para.push(t);
    i++;
  }
  flushPara();
  return <>{elements}</>;
}

export default function Markdown({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const blocks = parseBlocks(content || "");
  return (
    <div className={`text-sm ${className}`}>
      {blocks.map((b, i) =>
        b.type === "code" ? (
          <CodeBlock key={i} code={b.content} lang={b.lang} />
        ) : (
          <TextBlock key={i} text={b.content} />
        )
      )}
    </div>
  );
}
