# cairnmp-docs

The documentation of [CairnMP](https://github.com/CairnMP/cairnmp-mod), meant
for `docs.cairnmultiplayer.com`: how to install and play, how to host, how to
make a mod with `CairnMultiplayer.Api`, the full API reference, examples, and
how to get help or contribute.

Built with [Next.js](https://nextjs.org) and [Fumadocs](https://fumadocs.dev).

## Run it

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build, every page prerendered |
| `npm run start` | Serves the production build |
| `npm run lint` | ESLint |
| `npm run types:check` | Generates route types, then type-checks |
| `npm run api:sync` | Reads the API from a cairnmp-mod checkout and updates the reference |
| `npm run api:check` | Fails when the reference is behind that checkout |

## Deploy it

The `Dockerfile` builds the site and serves it with the standalone Next.js
server on port 3000, as the unprivileged `node` user:

```bash
docker build -t cairnmp-docs .
docker run --rm -p 3000:3000 cairnmp-docs
```

The build needs the network, to install the packages and fetch the Google
fonts. Set `PORT` to listen on another port.

## Write a page

Pages are MDX files under `content/docs/`. The site has two tabs:

| Folder | Tab and section |
| --- | --- |
| `content/docs/(docs)/` | **Documentation**: home, getting started, players, hosting, modding guide, examples, support, contributing. The `(docs)` group keeps its pages at `/docs/...`. |
| `content/docs/reference/` | **API Reference**: one page per type and member, at `/docs/reference/...` |

`(docs)/meta.json` orders the sidebar; `---Name---` entries are its section
headings. Every page has a `title` and a `description` in its frontmatter.
Beyond the [Fumadocs components](https://fumadocs.dev/docs/next/markdown)
(`Callout`, `Cards`, `Steps`, `Tabs`), pages can use `<Since v={2} />` to mark
something that needs a given API version, and `status: API 2` in the
frontmatter to show that badge in the sidebar.

## The API reference

`npm run api:sync` parses the public API in `../cairnmp-mod`
(`CairnMultiplayerMod/Api/*.cs`; set `CAIRNMP_MOD_DIR` to read another
checkout) and writes:

- `lib/api/api.json`: every type and member, with its signatures, the code's
  XML summary, and the API version that added it;
- one MDX page for each new type or member, and the `meta.json` of each type
  folder.

Never edit those generated files by hand: change the C# code, then sync. The
reference pages themselves are yours to write. Their frontmatter says what the
code cannot:

| Field | Meaning |
| --- | --- |
| `api` | The member the page documents, such as `MultiplayerApi.TryGetPlayer`. Set by the sync. |
| `runs` | `host` (host only), `shared` (any peer) or `local` (the local player's game) |
| `gameThread` | `true` when it must be called on the game thread |
| `members` | Notes for the members of a single-page type that the code leaves without a summary |

The page shows the signature, the parameters and the summary from the code,
then the MDX body: an **Example** section on every page, and **Notes** when
there is more to say.

## Where the code lives

| Path | Role |
| --- | --- |
| `app/docs/` | The docs layout and page template |
| `app/global.css` | Colors, fonts, sidebar headings and badges |
| `components/api/` | The reference: header, signatures, member tables, the filterable index |
| `components/` | The brand mark, the MDX components, the version badge |
| `lib/api.ts` | Reads `lib/api/api.json` and builds reference URLs |
| `lib/source.ts` | The content source, its frontmatter schema and sidebar plugins |
| `lib/shared.ts` | Site name and URLs |
| `scripts/sync-api.mjs` | The API reference generator |
