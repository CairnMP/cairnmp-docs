/** The cairn of the main site: four stacked stones. */
export function CairnMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={className}>
      <ellipse cx="16" cy="26.5" rx="11.5" ry="4" />
      <ellipse cx="15" cy="18.4" rx="8" ry="3.4" transform="rotate(-4 15 18.4)" />
      <ellipse cx="16.6" cy="11.4" rx="5.4" ry="2.8" transform="rotate(5 16.6 11.4)" />
      <ellipse cx="15.6" cy="5.4" rx="3" ry="2" />
    </svg>
  );
}

export function BrandTitle() {
  return (
    <span className="brand">
      <CairnMark className="brand__mark" />
      <span className="brand__rule" aria-hidden="true" />
      <span>
        CairnMP <span className="max-sm:hidden">Documentation</span>
        <span className="sm:hidden">Docs</span>
      </span>
    </span>
  );
}
