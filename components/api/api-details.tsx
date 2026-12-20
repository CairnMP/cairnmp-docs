import Link from 'next/link';
import type { TOCItemType } from 'fumadocs-core/toc';
import { highlight } from 'fumadocs-core/highlight';
import { CodeBlock, Pre } from 'fumadocs-ui/components/codeblock';
import {
  memberUrl,
  sourceUrl,
  typeUrl,
  type ApiEntry,
  type ApiMember,
  type ApiMemberKind,
  type ApiParam,
  type ApiRuns,
  type ApiType,
} from '@/lib/api';
import { KindBadge, RunsBadge, SinceBadge, ThreadBadge } from './badges';
import { InlineMd } from './inline-md';

const KIND_ORDER: [ApiMemberKind, string][] = [
  ['value', 'Values'],
  ['constant', 'Constants'],
  ['constructor', 'Constructors'],
  ['property', 'Properties'],
  ['field', 'Fields'],
  ['method', 'Methods'],
  ['event', 'Events'],
];

function groups(type: ApiType) {
  return KIND_ORDER.map(([kind, heading]) => ({
    kind,
    heading,
    slug: heading.toLowerCase(),
    members: type.members.filter((m) => m.kind === kind),
  })).filter((g) => g.members.length > 0);
}

async function Signature({ code }: { code: string }) {
  const rendered = await highlight(code, {
    lang: 'csharp',
    components: { pre: (props) => <Pre {...props} /> },
  });
  return <CodeBlock className="my-0">{rendered}</CodeBlock>;
}

/** The badges and the declaration that open a reference page, above its own text. */
export function ApiHeader({ entry, runs, gameThread }: { entry: ApiEntry; runs?: ApiRuns; gameThread?: boolean }) {
  const { type, member } = entry;
  const since = member ? member.since : type.since;
  return (
    <div className="not-prose mt-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <KindBadge type={type} member={member} />
        {runs && <RunsBadge value={runs} />}
        {gameThread && <ThreadBadge />}
        {since > 1 && <SinceBadge v={since} />}
        <span className="ms-auto text-sm text-fd-muted-foreground">
          {member && (
            <>
              Member of{' '}
              <Link href={typeUrl(type)} className="font-mono text-fd-primary hover:underline">
                {type.name}
                {type.generic}
              </Link>
              {' · '}
            </>
          )}
          <a href={sourceUrl(type)} className="text-fd-primary hover:underline">
            Source
          </a>
        </span>
      </div>
      {member ? <MemberSignatures member={member} /> : <Signature code={type.declaration} />}
    </div>
  );
}

function MemberSignatures({ member }: { member: ApiMember }) {
  const several = member.overloads.length > 1;
  const params = uniqueParams(member);
  const returns = member.overloads.find((o) => o.returns)?.returns;
  return (
    <>
      <h2 id="signature" className="sr-only">
        Signature
      </h2>
      {member.overloads.map((overload) => (
        <div key={overload.signature} className="flex flex-col gap-2">
          <Signature code={overload.signature} />
          {several && (overload.summary || overload.since > member.since) && (
            <p className="flex flex-wrap items-baseline gap-2 text-sm text-fd-muted-foreground">
              {overload.since > member.since && <SinceBadge v={overload.since} />}
              <span>
                <InlineMd text={overload.summary} />
              </span>
            </p>
          )}
        </div>
      ))}
      {params.length > 0 && <ParamTable params={params} />}
      {returns && (
        <p className="text-sm">
          <span className="font-semibold">Returns: </span>
          <InlineMd text={returns} />
        </p>
      )}
    </>
  );
}

function uniqueParams(member: ApiMember) {
  const seen = new Map<string, ApiParam>();
  for (const overload of member.overloads)
    for (const param of overload.params ?? []) if (!seen.has(param.name)) seen.set(param.name, param);
  return [...seen.values()];
}

function ParamTable({ params }: { params: ApiParam[] }) {
  return (
    <div>
      <h2 id="parameters" className="mb-2 text-base font-semibold">
        Parameters
      </h2>
      <table className="api-members">
        <tbody>
          {params.map((p) => (
            <tr key={p.name}>
              <td>
                {p.modifier ? `${p.modifier} ` : ''}
                {p.name}
              </td>
              <td>
                <code className="text-[0.82rem]">{p.type}</code>
                {p.default && <span className="text-fd-muted-foreground"> · optional, default {p.default}</span>}
                {p.summary && (
                  <div className="mt-1">
                    <InlineMd text={p.summary} />
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A type's members after its own text: a linked list, or the full detail when they have no
 * pages. `notes` describes members the code leaves without a summary.
 */
export function ApiMembers({ type, notes = {} }: { type: ApiType; notes?: Record<string, string> }) {
  return (
    <>
      {groups(type).map((group) => (
        <section key={group.kind}>
          <h2 id={group.slug}>{group.heading}</h2>
          {type.memberPages || group.kind === 'value' ? (
            <MemberTable type={type} members={group.members} notes={notes} />
          ) : (
            group.members.map((member) => (
              <MemberDetail key={member.slug} type={type} member={member} note={notes[member.name]} />
            ))
          )}
        </section>
      ))}
    </>
  );
}

function MemberTable({
  type,
  members,
  notes,
}: {
  type: ApiType;
  members: ApiMember[];
  notes: Record<string, string>;
}) {
  return (
    <table className="api-members not-prose">
      <tbody>
        {members.map((member) => (
          <tr key={member.slug} id={type.memberPages ? undefined : member.slug}>
            <td>
              {type.memberPages ? (
                <Link href={memberUrl(type, member)} className="text-fd-primary hover:underline">
                  {member.name}
                </Link>
              ) : (
                <>
                  {member.name}
                  {member.overloads[0].value !== undefined && (
                    <span className="text-fd-muted-foreground"> = {member.overloads[0].value}</span>
                  )}
                </>
              )}
            </td>
            <td>
              <InlineMd text={member.summary ?? notes[member.name]} />
              {member.since > type.since && (
                <>
                  {' '}
                  <SinceBadge v={member.since} />
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MemberDetail({ type, member, note }: { type: ApiType; member: ApiMember; note?: string }) {
  return (
    <div className="mb-6">
      <h3 id={member.slug} className="flex flex-wrap items-center gap-2 font-mono">
        {member.name}
        {member.since > type.since && <SinceBadge v={member.since} />}
      </h3>
      <div className="not-prose flex flex-col gap-2">
        {member.overloads.map((overload) => (
          <Signature key={overload.signature} code={overload.signature} />
        ))}
      </div>
      {(member.summary ?? note) && (
        <p>
          <InlineMd text={member.summary ?? note} />
        </p>
      )}
    </div>
  );
}

/** Table of contents entries for what the reference components render outside the MDX. */
export function apiToc(entry: ApiEntry, mdxToc: TOCItemType[]): TOCItemType[] {
  const { type, member } = entry;
  if (member) {
    const head: TOCItemType[] = [{ title: 'Signature', url: '#signature', depth: 2 }];
    if (member.overloads.some((o) => o.params?.length)) head.push({ title: 'Parameters', url: '#parameters', depth: 2 });
    return [...head, ...mdxToc];
  }
  const tail: TOCItemType[] = [];
  for (const group of groups(type)) {
    tail.push({ title: group.heading, url: `#${group.slug}`, depth: 2 });
    if (!type.memberPages && group.kind !== 'value')
      for (const m of group.members) tail.push({ title: m.name, url: `#${m.slug}`, depth: 3 });
  }
  return [...mdxToc, ...tail];
}

