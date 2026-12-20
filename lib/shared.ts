import { createGetUrl } from 'fumadocs-core/source';

export const appName = 'CairnMP Documentation';
export const docsRoute = '/docs';
export const docsImageRoute = '/og/docs';

export const siteUrl = 'https://docs.cairnmultiplayer.com';
export const mainSiteUrl = 'https://cairnmultiplayer.com';
export const modRepoUrl = 'https://github.com/CairnMP/cairnmp-mod';
export const exampleRepoUrl = 'https://github.com/CairnMP/cairnmp-mod-example';
export const discordUrl = 'https://discord.gg/mNzWWYPmS4';
export const guideUrl = `${mainSiteUrl}/guide`;

/** The repository these pages are edited in, for the "Open on GitHub" link of each page. */
export const gitConfig = {
  user: 'CairnMP',
  repo: 'cairnmp-docs',
  branch: 'master',
};

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, 'image.png'];

  return { segments, url: getImageUrl(segments, page.locale) };
}
