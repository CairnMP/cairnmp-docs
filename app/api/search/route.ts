import { createFromSource } from 'fumadocs-core/search/server';
import { pageDescription, source } from '@/lib/source';

export const { GET } = createFromSource(source, {
  async buildIndex(page) {
    const data = page.data as typeof page.data & { structuredData: unknown };
    const structuredData =
      typeof data.structuredData === 'function' ? await data.structuredData() : data.structuredData;
    return {
      id: page.url,
      url: page.url,
      title: page.data.title,
      description: pageDescription(page),
      structuredData,
    };
  },
});
