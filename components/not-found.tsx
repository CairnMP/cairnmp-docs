import Link from 'fumadocs-core/link';
import { buttonVariants } from 'fumadocs-ui/components/ui/button';
import { cn } from '@/lib/cn';
import { docsRoute } from '@/lib/shared';

const pages = [
  { url: `${docsRoute}/install`, text: 'Install CairnMP' },
  { url: `${docsRoute}/support/troubleshooting`, text: 'Troubleshooting' },
  { url: `${docsRoute}/reference`, text: 'API Reference' },
];

/**
 * The body of both 404 pages: under /docs it sits in the docs layout, so the
 * sidebar stays; anywhere else, under the header alone.
 */
export function NotFoundContent({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center',
        className,
      )}
    >
      <p className="font-mono text-sm text-fd-muted-foreground">404</p>
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="max-w-md text-fd-muted-foreground">
        This page does not exist or has moved. Search the docs, or start from one of these pages.
      </p>
      <Link href={docsRoute} className={buttonVariants({ variant: 'primary', className: 'mt-2' })}>
        Documentation home
      </Link>
      <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
        {pages.map((page) => (
          <li key={page.url}>
            <Link href={page.url} className="text-fd-primary underline underline-offset-4">
              {page.text}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
