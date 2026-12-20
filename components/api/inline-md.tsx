import Link from 'next/link';
import { Fragment } from 'react';

const TOKEN = /\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`/g;

/** Renders the code spans and links of API summaries and member notes; nothing else. */
export function InlineMd({ text }: { text: string | undefined }) {
  if (!text) return null;
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    parts.push(text.slice(last, m.index));
    parts.push(
      m[2] ? (
        <Link key={m.index} href={m[2]}>
          {/^`.*`$/.test(m[1]) ? <code>{m[1].slice(1, -1)}</code> : m[1]}
        </Link>
      ) : (
        <code key={m.index}>{m[3]}</code>
      ),
    );
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <Fragment>{parts}</Fragment>;
}
