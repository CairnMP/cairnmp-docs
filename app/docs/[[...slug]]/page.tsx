import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/notebook/page';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { ApiHeader, ApiMembers, apiToc } from '@/components/api/api-details';
import { InlineMd } from '@/components/api/inline-md';
import { getMDXComponents } from '@/components/mdx';
import { entrySummary, findApi } from '@/lib/api';
import { getPageImageUrl, gitConfig } from '@/lib/shared';
import { pageDescription, source } from '@/lib/source';

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();

  const { body: MDX, toc } = await page.data.load();
  const entry = findApi(page.data.api);
  const markdownUrl = `${page.url}.md`;
  const description = page.data.description ?? (entry && <InlineMd text={entrySummary(entry)} />);

  return (
    <DocsPage toc={entry ? apiToc(entry, toc) : toc} full={page.data.full}>
      <DocsTitle className={entry ? 'font-mono' : undefined}>{page.data.title}</DocsTitle>
      {description && <DocsDescription className="mb-0">{description}</DocsDescription>}
      <div className="flex flex-row gap-2 items-center border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover
          markdownUrl={markdownUrl}
          githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/content/docs/${encodeURI(page.path)}`}
        />
      </div>
      <DocsBody>
        {entry && <ApiHeader entry={entry} runs={page.data.runs} gameThread={page.data.gameThread} />}
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(source, page),
          })}
        />
        {entry && !entry.member && <ApiMembers type={entry.type} notes={page.data.members} />}
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const params = await props.params;
  const page = source.getPage(params.slug);
  if (!page) notFound();
  const entry = findApi(page.data.api);

  return {
    title: entry?.member ? `${entry.type.name}.${entry.member.name}` : page.data.title,
    description: pageDescription(page),
    openGraph: {
      images: getPageImageUrl(page).url,
    },
  };
}
