/** Marks text about a member that needs this version of the public API, such as `<Since v={2} />`. */
export function Since({ v }: { v: number }) {
  return (
    <span className="badge badge--since" title={`Needs CairnMultiplayer.Api version ${v} or later`}>
      API {v}
    </span>
  );
}

/** The sidebar badge of a page whose frontmatter sets `status`, or of an API member added later. */
export function renderStatusBadge(status: string) {
  return (
    <span className="ms-auto ps-2">
      <span className="badge badge--since">{status}</span>
    </span>
  );
}
