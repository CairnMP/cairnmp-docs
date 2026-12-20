'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { ApiRuns } from '@/lib/api';
import { RunsBadge, SinceBadge, ThreadBadge } from './badges';

export interface ApiIndexRow {
  name: string;
  url: string;
  signature: string;
  summary: string;
  since: number;
  runs?: ApiRuns;
  gameThread: boolean;
}

export interface ApiIndexGroup {
  name: string;
  kind: string;
  url: string;
  since: number;
  rows: ApiIndexRow[];
}

type RunsFilter = 'all' | ApiRuns;

const RUNS_FILTERS: { value: RunsFilter; label: string }[] = [
  { value: 'all', label: 'all' },
  { value: 'shared', label: 'any peer' },
  { value: 'host', label: 'host' },
  { value: 'local', label: 'local' },
];

function Chips<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1 font-mono text-sm">
      <span className="me-1 font-sans font-semibold text-fd-foreground">{label}:</span>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className="min-h-9 rounded-md px-2.5 text-fd-muted-foreground hover:bg-fd-accent aria-checked:bg-fd-foreground aria-checked:text-fd-background"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** The filterable list behind the API Reference home page. */
export function ApiIndexList({ groups, version }: { groups: ApiIndexGroup[]; version: number }) {
  const [query, setQuery] = useState('');
  const [runs, setRuns] = useState<RunsFilter>('all');
  const [since, setSince] = useState(0);

  const visible = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return groups
      .map((group) => {
        const typeMatches = words.every((w) => group.name.toLowerCase().includes(w));
        const rows = group.rows.filter((row) => {
          if (runs !== 'all' && row.runs !== runs) return false;
          if (since && Math.max(row.since, group.since) < since) return false;
          const text = `${group.name}.${row.name} ${row.summary}`.toLowerCase();
          return typeMatches || words.every((w) => text.includes(w));
        });
        return { ...group, rows };
      })
      .filter((group) => group.rows.length > 0);
  }, [groups, query, runs, since]);

  const count = visible.reduce((n, g) => n + g.rows.length, 0);

  return (
    <div className="not-prose flex flex-col gap-4">
      <div className="sticky top-(--fd-docs-row-3) z-10 -mx-2 flex flex-col gap-3 border-b bg-fd-background/95 px-2 py-3 backdrop-blur">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Filter
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="TryGetPlayer, chat, state…"
            autoComplete="off"
            spellCheck={false}
            className="min-h-10 rounded-md border bg-fd-card px-3 font-mono text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-fd-ring"
          />
        </label>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Chips label="Runs on" value={runs} options={RUNS_FILTERS} onChange={setRuns} />
          <Chips
            label="API"
            value={since}
            options={[
              { value: 0, label: 'all' },
              { value: version, label: `new in ${version}` },
            ]}
            onChange={setSince}
          />
          <span className="ms-auto text-sm text-fd-muted-foreground" aria-live="polite">
            {count} {count === 1 ? 'member' : 'members'}
          </span>
        </div>
      </div>

      {visible.map((group) => (
        <section key={group.name} aria-labelledby={`index-${group.name}`}>
          <h2 id={`index-${group.name}`} className="mb-1 flex items-baseline gap-2 px-2 text-sm">
            <span className="font-mono text-xs text-fd-muted-foreground">{group.kind}</span>
            <Link href={group.url} className="font-mono font-semibold text-fd-primary hover:underline">
              {group.name}
            </Link>
            {group.since > 1 && <SinceBadge v={group.since} />}
          </h2>
          <ul>
            {group.rows.map((row) => (
              <li key={row.url}>
                <Link href={row.url} className="api-index-row" title={row.summary || undefined}>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="api-index-row__name">{row.name}</span>
                    {row.runs && <RunsBadge value={row.runs} />}
                    {row.gameThread && <ThreadBadge />}
                    {row.since > group.since && <SinceBadge v={row.since} />}
                  </span>
                  <span className="api-index-row__signature">{row.signature}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {count === 0 && <p className="px-2 text-fd-muted-foreground">No member matches these filters.</p>}
    </div>
  );
}
