import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { BrandTitle } from '@/components/brand';
import { mainSiteUrl, modRepoUrl } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <BrandTitle />,
    },
    githubUrl: modRepoUrl,
    links: [
      {
        text: 'cairnmultiplayer.com',
        url: mainSiteUrl,
        external: true,
        secondary: true,
      },
    ],
  };
}
