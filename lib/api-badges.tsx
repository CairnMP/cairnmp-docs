import type { LoaderPlugin } from 'fumadocs-core/source';
import { renderStatusBadge } from '@/components/since';
import { entrySince, findApi } from './api';

/**
 * Adds "API 2" in the sidebar to a reference page whose type or member API 1 lacks.
 * A member only gets it when its type is older, so a new type is marked once.
 */
export function apiBadgesPlugin(): LoaderPlugin {
  return {
    name: 'cairnmp:api-badges',
    transformPageTree: {
      file(node, filePath) {
        if (!filePath) return node;
        const file = this.storage.read(filePath);
        if (file?.format !== 'page') return node;
        const entry = findApi((file.data as { api?: string }).api);
        if (!entry) return node;
        const since = entrySince(entry);
        const inherited = entry.member ? entry.type.since : 1;
        if (since > inherited) node.name = <>{node.name}{renderStatusBadge(`API ${since}`)}</>;
        return node;
      },
    },
  };
}
