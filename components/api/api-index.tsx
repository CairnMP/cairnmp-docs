import { api, memberUrl, plainText, typeUrl, type ApiMember, type ApiRuns } from '@/lib/api';
import { source } from '@/lib/source';
import { ApiIndexList, type ApiIndexGroup } from './api-index-list';

function shortSignature(member: ApiMember) {
  const overload = member.overloads[0];
  const more = member.overloads.length > 1 ? `  +${member.overloads.length - 1} overload` : '';
  switch (member.kind) {
    case 'method':
    case 'constructor': {
      const params = (overload.params ?? [])
        .map((p) => `${p.modifier ? `${p.modifier} ` : ''}${p.type} ${p.name}`)
        .join(', ');
      const returns = overload.type && overload.type !== 'void' ? ` → ${overload.type}` : '';
      return `(${params})${returns}${more}`;
    }
    case 'value':
    case 'constant':
      return `= ${overload.value}`;
    default:
      return `: ${overload.type}${overload.value ? ` = ${overload.value}` : ''}`;
  }
}

/** Every type and member of the API on one page, in sidebar order, as FiveM lists its natives. */
export function ApiIndex() {
  const pages = new Map(source.getPages().flatMap((p) => (p.data.api ? [[p.data.api, p.data] as const] : [])));
  const order = source
    .getPageTree()
    .children.flatMap((node) => (node.type === 'folder' && node.root ? node.children : []));
  const typeOrder = order.flatMap((node) => {
    const url = node.type === 'folder' ? node.index?.url : node.type === 'page' ? node.url : undefined;
    return url ? [url] : [];
  });

  const groups: ApiIndexGroup[] = [...api.types]
    .sort((a, b) => typeOrder.indexOf(typeUrl(a)) - typeOrder.indexOf(typeUrl(b)))
    .map((type) => ({
      name: `${type.name}${type.generic}`,
      kind: type.kind,
      url: typeUrl(type),
      since: type.since,
      rows: type.members.map((member) => {
        const page = pages.get(`${type.name}.${member.name}`);
        return {
          name: member.name,
          url: memberUrl(type, member),
          signature: shortSignature(member),
          summary: plainText(member.summary) ?? '',
          since: member.since,
          runs: page?.runs as ApiRuns | undefined,
          gameThread: page?.gameThread ?? false,
        };
      }),
    }));

  return <ApiIndexList groups={groups} version={api.version} />;
}
