import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

const TOKEN_PATTERN = /https?:\/\/[^\s<]+|www\.[^\s<]+|(?<![@\w.-])(?:[\p{L}\p{N}-]+\.)+[a-z]{2,}(?:\/[^\s<]*)?|#[\p{L}\p{N}_]{2,}/giu;
const TRAILING_URL_PUNCTUATION = /[.,!?;:)}\]]+$/;

function safeUrl(value: string) {
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}

export function TextWithLinks({ text, className }: { text: string; className?: string }) {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  TOKEN_PATTERN.lastIndex = 0;

  while ((match = TOKEN_PATTERN.exec(text)) !== null) {
    const token = match[0];
    const start = match.index;
    if (start > cursor) nodes.push(text.slice(cursor, start));

    if (token.startsWith("#")) {
      const tag = token.slice(1);
      nodes.push(
        <Link key={`tag-${start}`} to="/hashtag/$tag" params={{ tag }} className="font-semibold text-violet-400 hover:text-violet-300 hover:underline">
          {token}
        </Link>,
      );
      cursor = start + token.length;
      continue;
    }

    const trimmed = token.replace(TRAILING_URL_PUNCTUATION, "");
    const suffix = token.slice(trimmed.length);
    const href = safeUrl(trimmed);
    if (href) {
      nodes.push(
        <a key={`url-${start}`} href={href} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-violet-400 underline decoration-violet-400/40 underline-offset-2 hover:text-violet-300">
          {trimmed}
        </a>,
      );
      if (suffix) nodes.push(suffix);
    } else {
      nodes.push(token);
    }
    cursor = start + token.length;
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return <span className={className}>{nodes}</span>;
}
