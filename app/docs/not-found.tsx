import { NotFoundContent } from '@/components/not-found';

/** A /docs URL that matches no page, shown inside the docs layout. */
export default function NotFound() {
  // The docs layout is a grid: without its area, the page lands in the sidebar column.
  return <NotFoundContent className="[grid-area:main]" />;
}
