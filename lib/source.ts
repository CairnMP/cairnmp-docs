import { llms, loader } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/lucide-icons';
import { statusBadgesPlugin } from 'fumadocs-core/source/plugins/status-badges';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { defineDocs } from 'fumadocs-mdx/macro';
import { z } from 'zod';
import { renderStatusBadge } from '@/components/since';
import { entrySummary, findApi, plainText } from './api';
import { apiBadgesPlugin } from './api-badges';
import { docsRoute } from './shared';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema.extend({
      /** A sidebar badge, such as "API 2" for a guide page about members API 1 lacks. */
      status: z.string().optional(),
      /** The type or member a reference page documents: `MultiplayerApi.TryGetPlayer`. */
      api: z.string().optional(),
      /** Where a member can be used: on the host only, on any peer, or on the local player's game only. */
      runs: z.enum(['host', 'shared', 'local']).optional(),
      /** The member must be called on Unity's main thread. */
      gameThread: z.boolean().optional(),
      /** A description for members the code leaves without a summary, keyed by member name. */
      members: z.record(z.string(), z.string()).optional(),
    }),
  },
  meta: {
    schema: metaSchema,
  },
});

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader(docs.toFumadocsSource(), {
  baseUrl: docsRoute,
  plugins: [
    lucideIconsPlugin(),
    statusBadgesPlugin({ renderBadge: renderStatusBadge }),
    apiBadgesPlugin(),
  ],
});

export type DocsPage = ReturnType<typeof source.getPages>[number];

/** The frontmatter description, or for a reference page the member's summary from the code. */
export function pageDescription(page: DocsPage) {
  return page.data.description ?? plainText(entrySummary(findApi(page.data.api)));
}

export const docsLlms = llms(source, {
  renderPage: async (page) => {
    const entry = findApi(page.data.api);
    const signatures = entry
      ? `\n\`\`\`csharp\n${(entry.member ? entry.member.overloads.map((o) => o.signature) : [entry.type.declaration]).join('\n\n')}\n\`\`\`\n`
      : '';
    const description = pageDescription(page);
    return `# ${page.data.title} (${page.url})
${description ? `\n${description}\n` : ''}${signatures}
${await page.data.getText('processed')}`;
  },
});
