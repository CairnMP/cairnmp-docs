import type { Metadata } from 'next';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { NotFoundContent } from '@/components/not-found';
import { baseOptions } from '@/lib/layout.shared';

export const metadata: Metadata = {
  title: 'Page not found',
};

/** URLs outside /docs. The header keeps the search and the links back. */
export default function NotFound() {
  return (
    <HomeLayout {...baseOptions()}>
      <NotFoundContent />
    </HomeLayout>
  );
}
