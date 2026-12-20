import { Cpu, Monitor, Server, Users } from 'lucide-react';
import { kindLabels, type ApiMember, type ApiRuns, type ApiType } from '@/lib/api';

const runs: Record<ApiRuns, { label: string; title: string; icon: typeof Server }> = {
  host: { label: 'Host only', title: 'Works on the host. On another player it refuses or does nothing.', icon: Server },
  shared: { label: 'Any peer', title: 'Works on every player of the session, the host included.', icon: Users },
  local: { label: 'Local player', title: "Acts on the local player's game only.", icon: Monitor },
};

export function RunsBadge({ value }: { value: ApiRuns }) {
  const { label, title, icon: Icon } = runs[value];
  return (
    <span className={`badge badge--${value}`} title={title}>
      <Icon aria-hidden="true" />
      {label}
    </span>
  );
}

export function ThreadBadge() {
  return (
    <span className="badge badge--thread" title="Call it on the game thread, Unity's main thread.">
      <Cpu aria-hidden="true" />
      Game thread
    </span>
  );
}

export function SinceBadge({ v }: { v: number }) {
  return (
    <span className="badge badge--since" title={`Needs CairnMultiplayer.Api version ${v} or later`}>
      API {v}
    </span>
  );
}

export function KindBadge({ type, member }: { type: ApiType; member?: ApiMember }) {
  const kind = member ? member.kind : type.kind;
  const isStatic = member ? member.static && kind !== 'constant' && kind !== 'value' : type.declaration.includes(' static ');
  const label = kindLabels[kind];
  return <span className="badge">{isStatic ? `Static ${label.toLowerCase()}` : label}</span>;
}

/** The legend shown above the API index: the same badges, explained once. */
export function RunsLegend() {
  return (
    <ul className="not-prose flex flex-wrap gap-x-5 gap-y-2 text-sm text-fd-muted-foreground">
      {(Object.keys(runs) as ApiRuns[]).map((key) => (
        <li key={key} className="flex items-center gap-2">
          <RunsBadge value={key} />
          {runs[key].title}
        </li>
      ))}
      <li className="flex items-center gap-2">
        <ThreadBadge />
        Call it on the game thread.
      </li>
    </ul>
  );
}
