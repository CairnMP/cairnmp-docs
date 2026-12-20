import { DocsLayout } from 'fumadocs-ui/layouts/notebook';
import { baseOptions } from '@/lib/layout.shared';
import { source } from '@/lib/source';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  const { nav, ...base } = baseOptions();

  return (
    <DocsLayout {...base} tree={source.getPageTree()} nav={{ ...nav, mode: 'top' }} tabMode="navbar">
      {children}
    </DocsLayout>
  );
}
