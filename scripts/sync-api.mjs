#!/usr/bin/env node
/*
 * Reads CairnMultiplayer.Api from a cairnmp-mod checkout and writes lib/api/api.json:
 * every public type and member, with its signature, its XML summary and the API
 * version that added it. It also creates the reference page of any type or member
 * that has none, and rewrites the generated meta.json of each type folder.
 *
 *   node scripts/sync-api.mjs            sync from ../cairnmp-mod
 *   node scripts/sync-api.mjs --check    fail if api.json or the pages are out of date
 *   node scripts/sync-api.mjs --mod DIR  read another checkout (or set CAIRNMP_MOD_DIR)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const API_DIR = 'CairnMultiplayerMod/Api';
const OUTPUT = join(root, 'lib/api/api.json');
const REFERENCE_DIR = join(root, 'content/docs/reference');
const REFERENCE_URL = '/docs/reference';

/** The last CairnMP release that shipped each earlier API version. */
const BASELINES = [{ api: 1, ref: 'v2.9.2' }];

const args = process.argv.slice(2);
const check = args.includes('--check');
const modArg = args.indexOf('--mod');
const modDir = resolve(
  root,
  modArg >= 0 ? args[modArg + 1] : (process.env.CAIRNMP_MOD_DIR ?? '../cairnmp-mod'),
);

// ------------------------------------------------------------------ parsing

const TYPE_RE =
  /^public\s+((?:(?:static|sealed|readonly|abstract|partial)\s+)*)(class|struct|enum|interface)\s+(\w+)(<[^>]+>)?/;
const MODIFIERS = new Set([
  'public', 'static', 'override', 'virtual', 'abstract', 'sealed', 'new', 'readonly', 'extern', 'unsafe', 'async',
  'const', 'event', 'required',
]);

function stripCode(line) {
  return line
    .replace(/@?\$?"(?:\\.|""|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])'/g, "''")
    .replace(/\/\/.*$/, '');
}

function count(text, char) {
  let n = 0;
  for (const c of text) if (c === char) n++;
  return n;
}

/** Splits on commas outside of <>, () and []. */
function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if ('<([{'.includes(c)) depth++;
    else if ('>)]}'.includes(c)) depth--;
    else if (c === ',' && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  const last = text.slice(start).trim();
  if (last) parts.push(last);
  return parts;
}

function parseParams(text) {
  return splitTopLevel(text).map((param) => {
    const [declaration, ...rest] = param.split(/\s*=\s*/);
    const m = /^(?:(out|ref|in|params|this)\s+)?(.+?)\s+(\w+)$/.exec(declaration.trim());
    if (!m) throw new Error(`Cannot read the parameter "${param}"`);
    return {
      name: m[3],
      type: m[2],
      ...(m[1] ? { modifier: m[1] } : {}),
      ...(rest.length ? { default: rest.join(' = ') } : {}),
    };
  });
}

/** Finds the first `=>`, `{` or `;` outside parentheses. */
function findTerminator(text) {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (depth === 0) {
      if (c === '=' && text[i + 1] === '>') return { index: i, token: '=>' };
      if (c === '{' || c === ';') return { index: i, token: c };
    }
  }
  return null;
}

function stripModifiers(text) {
  const words = text.split(/\s+/);
  while (words.length && MODIFIERS.has(words[0])) words.shift();
  return words.join(' ');
}

function readDoc(lines) {
  const text = lines.join('\n');
  const tag = (name) => new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(text)?.[1];
  const params = {};
  for (const m of text.matchAll(/<param name="(\w+)">([\s\S]*?)<\/param>/g)) params[m[1]] = m[2];
  return { summary: tag('summary'), returns: tag('returns'), remarks: tag('remarks'), params };
}

function readDeclaration(text, type, doc) {
  const flat = text.replace(/\s+/g, ' ').trim();
  const end = findTerminator(flat);
  if (!end) return undefined;
  const declaration = flat.slice(0, end.index).trim();
  const rest = flat.slice(end.index);
  const isStatic = /\bstatic\b/.test(declaration) || /\bconst\b/.test(declaration);

  if (/\bevent\b/.test(declaration)) {
    const name = /(\w+)$/.exec(declaration)[1];
    return { name, kind: 'event', static: isStatic, signature: `${declaration};`, type: typeOf(declaration, name), doc };
  }

  const paren = declaration.indexOf('(');
  if (paren >= 0) {
    const head = declaration.slice(0, paren).trim();
    const withoutTypeParams = stripTrailingGeneric(head);
    const name = /(\w+)$/.exec(withoutTypeParams)[1];
    const close = declaration.lastIndexOf(')');
    const params = parseParams(declaration.slice(paren + 1, close));
    const isConstructor = name === type.name;
    return {
      name,
      kind: isConstructor ? 'constructor' : 'method',
      static: isStatic,
      signature: formatSignature(head, params),
      ...(isConstructor ? {} : { type: typeOf(withoutTypeParams, name) }),
      params,
      doc,
    };
  }

  if (end.token === ';') {
    const [left, ...value] = declaration.split(/\s*=\s*/);
    const name = /(\w+)$/.exec(left)[1];
    const kind = /\bconst\b/.test(left) ? 'constant' : 'field';
    return {
      name,
      kind,
      static: isStatic,
      signature: `${declaration};`,
      type: typeOf(left, name),
      ...(value.length ? { value: value.join(' = ') } : {}),
      doc,
    };
  }

  const name = /(\w+)$/.exec(declaration)[1];
  let accessors = '{ get; }';
  let initializer = '';
  if (end.token === '{') {
    const m = /^\{\s*((?:(?:get|set|init)\s*;\s*)+)\}(?:\s*=\s*([^;]+);)?/.exec(rest);
    if (m) {
      accessors = `{ ${m[1].replace(/\s+/g, ' ').trim()} }`;
      if (m[2]) initializer = ` = ${m[2].trim()};`;
    }
  }
  return {
    name,
    kind: 'property',
    static: isStatic,
    signature: formatProperty(`${declaration} ${accessors}`, initializer),
    type: typeOf(declaration, name),
    ...(initializer ? { value: initializer.slice(3, -1) } : {}),
    doc,
  };
}

/** `Register<T>` becomes `Register`: a method's own type parameters are not its name. */
function stripTrailingGeneric(head) {
  if (!head.endsWith('>')) return head;
  let depth = 0;
  for (let i = head.length - 1; i >= 0; i--) {
    if (head[i] === '>') depth++;
    else if (head[i] === '<' && --depth === 0) return head.slice(0, i);
  }
  return head;
}

function typeOf(declaration, name) {
  return stripModifiers(declaration.slice(0, declaration.lastIndexOf(name)).trim());
}

/**
 * The longest signature line, in characters: a code block holds about 72 at
 * 1280 px, where the table of contents takes its column.
 */
const SIGNATURE_WIDTH = 72;

/** Keeps short signatures on one line and puts each parameter of a long one on its own. */
function formatSignature(head, params) {
  const inline = `${head}(${params.map(formatParam).join(', ')})`;
  if (inline.length <= SIGNATURE_WIDTH || params.length === 0) return inline;
  return `${head}(\n${params.map((p) => `    ${formatParam(p)}`).join(',\n')})`;
}

/** Moves the initializer of a long property to its own line. */
function formatProperty(head, initializer) {
  const inline = `${head}${initializer}`;
  if (inline.length <= SIGNATURE_WIDTH || !initializer) return inline;
  return `${head}\n    ${initializer.trimStart()}`;
}

function formatParam(p) {
  return `${p.modifier ? `${p.modifier} ` : ''}${p.type} ${p.name}${p.default ? ` = ${p.default}` : ''}`;
}

function parseFile(text, file) {
  const types = [];
  let depth = 0;
  let doc = [];
  let type = null;
  let pending = null;

  const finish = () => {
    const member = readDeclaration(pending.text, type, pending.doc);
    if (!member) return false;
    type.members.push(member);
    return true;
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const code = line.startsWith('//') ? '' : stripCode(line);

    if (pending) {
      pending.text += ` ${code}`;
      if (finish()) pending = null;
    } else if (line.startsWith('///')) {
      doc.push(line.slice(3));
    } else if (line === '' || line.startsWith('[')) {
      // Blank lines and attributes keep the doc comment above them.
    } else if (depth === 0 && TYPE_RE.test(line)) {
      const m = TYPE_RE.exec(line);
      const modifiers = m[1].trim().split(/\s+/).filter(Boolean);
      type = {
        name: m[3],
        generic: m[4] ?? '',
        kind: m[2],
        declaration: `public ${modifiers.length ? `${modifiers.join(' ')} ` : ''}${m[2]} ${m[3]}${m[4] ?? ''}`,
        file,
        doc,
        members: [],
      };
      types.push(type);
      doc = [];
    } else if (depth === 1 && type && type.kind === 'enum') {
      const m = /^(\w+)\s*(?:=\s*([^,]+?))?\s*,?$/.exec(line);
      if (m) {
        type.members.push({
          name: m[1],
          kind: 'value',
          static: true,
          signature: m[2] ? `${m[1]} = ${m[2]}` : m[1],
          ...(m[2] ? { value: m[2] } : {}),
          doc,
        });
      }
      doc = [];
    } else if (depth === 1 && type && line.startsWith('public ')) {
      pending = { text: code, doc };
      doc = [];
      if (finish()) pending = null;
    } else {
      doc = [];
    }

    depth += count(code, '{') - count(code, '}');
  }
  return types;
}

// ---------------------------------------------------------------- the model

function kebab(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

function overloadKey(type, member) {
  const params = member.params?.map((p) => `${p.modifier ?? ''}${p.type}`).join(',');
  return `${type.name}.${member.name}${params === undefined ? '' : `(${params})`}`;
}

function git(...gitArgs) {
  return execFileSync('git', ['-C', modDir, ...gitArgs], { encoding: 'utf8', maxBuffer: 16 << 20 });
}

function readBaseline(ref) {
  const files = git('ls-tree', '--name-only', `${ref}:${API_DIR}`)
    .split('\n')
    .filter((f) => f.endsWith('.cs'));
  const types = files.flatMap((f) => parseFile(git('show', `${ref}:${API_DIR}/${f}`), f));
  const keys = new Set();
  for (const type of types) {
    keys.add(type.name);
    for (const member of type.members) keys.add(overloadKey(type, member));
  }
  return keys;
}

function build() {
  if (!existsSync(join(modDir, API_DIR))) {
    console.error(`No ${API_DIR} in ${modDir}. Pass --mod <cairnmp-mod checkout> or set CAIRNMP_MOD_DIR.`);
    process.exit(2);
  }

  const files = readdirSync(join(modDir, API_DIR))
    .filter((f) => f.endsWith('.cs'))
    .sort();
  const parsed = files.flatMap((f) => parseFile(readFileSync(join(modDir, API_DIR, f), 'utf8'), f));
  const version = Number(
    /const\s+int\s+Version\s*=\s*(\d+)/.exec(readFileSync(join(modDir, API_DIR, 'MultiplayerApi.cs'), 'utf8'))[1],
  );
  const baselines = BASELINES.map((b) => ({ api: b.api, keys: readBaseline(b.ref) }));
  const since = (key) => baselines.find((b) => b.keys.has(key))?.api ?? version;

  // Types with methods get a page per member; the others, data and enums, get one page.
  const byName = new Map(parsed.map((t) => [t.name, t]));
  for (const type of parsed) {
    type.slug = kebab(type.name);
    type.memberPages = type.members.some((m) => m.kind === 'method');
  }

  const urlOf = (type, member) => {
    if (!member) return `${REFERENCE_URL}/${type.slug}`;
    const slug = member.kind === 'constructor' ? 'constructor' : kebab(member.name);
    return type.memberPages ? `${REFERENCE_URL}/${type.slug}/${slug}` : `${REFERENCE_URL}/${type.slug}#${slug}`;
  };

  const resolveCref = (cref, context) => {
    const plain = cref.replace(/^[A-Z]:/, '').replace(/\{[^}]*\}/g, '').replace(/\(.*\)$/, '');
    const [first, second] = plain.split('.');
    const type = second ? byName.get(first) : undefined;
    if (type) {
      const member = type.members.find((m) => m.name === second);
      return `[\`${first}.${second}\`](${urlOf(type, member)})`;
    }
    const member = context.members.find((m) => m.name === first);
    if (member) return `[\`${first}\`](${urlOf(context, member)})`;
    const other = byName.get(first);
    return other ? `[\`${first}\`](${urlOf(other)})` : `\`${plain}\``;
  };

  const markdown = (xml, context) => {
    if (!xml) return undefined;
    return xml
      .replace(/<see\s+cref="([^"]+)"\s*\/>/g, (_, cref) => resolveCref(cref, context))
      .replace(/<see\s+langword="([^"]+)"\s*\/>/g, '`$1`')
      .replace(/<(?:paramref|typeparamref)\s+name="([^"]+)"\s*\/>/g, '`$1`')
      .replace(/<c>([\s\S]*?)<\/c>/g, '`$1`')
      .replace(/<\/?para>/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const types = parsed.map((type) => {
    const doc = readDoc(type.doc);
    const groups = new Map();
    for (const member of type.members) {
      const name = member.kind === 'constructor' ? 'constructor' : member.name;
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(member);
    }

    const members = [...groups.entries()].map(([name, overloads]) => {
      const first = overloads[0];
      const items = overloads.map((member) => {
        const memberDoc = readDoc(member.doc);
        return {
          signature: member.signature,
          ...(member.type !== undefined ? { type: member.type } : {}),
          ...(member.value !== undefined ? { value: member.value } : {}),
          ...(memberDoc.summary ? { summary: markdown(memberDoc.summary, type) } : {}),
          ...(memberDoc.returns ? { returns: markdown(memberDoc.returns, type) } : {}),
          ...(memberDoc.remarks ? { remarks: markdown(memberDoc.remarks, type) } : {}),
          ...(member.params
            ? {
                params: member.params.map((p) => ({
                  ...p,
                  ...(memberDoc.params[p.name] ? { summary: markdown(memberDoc.params[p.name], type) } : {}),
                })),
              }
            : {}),
          since: since(overloadKey(type, member)),
        };
      });
      return {
        name: first.kind === 'constructor' ? type.name : name,
        slug: name === 'constructor' ? 'constructor' : kebab(name),
        kind: first.kind,
        static: first.static,
        since: Math.min(...items.map((i) => i.since)),
        ...(items.find((i) => i.summary) ? { summary: items.find((i) => i.summary).summary } : {}),
        overloads: items,
      };
    });

    return {
      name: type.name,
      slug: type.slug,
      kind: type.kind,
      generic: type.generic,
      declaration: type.declaration,
      file: `${API_DIR}/${type.file}`,
      since: since(type.name),
      memberPages: type.memberPages,
      ...(doc.summary ? { summary: markdown(doc.summary, type) } : {}),
      members,
    };
  });

  return { version, baselines: BASELINES, types };
}

// ------------------------------------------------------------------- pages

const KIND_GROUPS = [
  ['constant', 'Constants'],
  ['constructor', 'Constructors'],
  ['property', 'Properties'],
  ['field', 'Fields'],
  ['method', 'Methods'],
  ['event', 'Events'],
];

function expectedPages(api) {
  const pages = new Map();
  for (const type of api.types) {
    const title = `${type.name}${type.generic}`;
    if (!type.memberPages) {
      pages.set(join(REFERENCE_DIR, `${type.slug}.mdx`), { title, api: type.name });
      continue;
    }
    pages.set(join(REFERENCE_DIR, type.slug, 'index.mdx'), { title, api: type.name });
    for (const member of type.members) {
      const name = member.kind === 'constructor' ? `${type.name} constructor` : member.name;
      pages.set(join(REFERENCE_DIR, type.slug, `${member.slug}.mdx`), { title: name, api: `${type.name}.${member.name}` });
    }
  }
  return pages;
}

function folderMeta(type) {
  const pages = [];
  for (const [kind, heading] of KIND_GROUPS) {
    const members = type.members.filter((m) => m.kind === kind);
    if (!members.length) continue;
    pages.push(`---${heading}---`, ...members.map((m) => m.slug).sort());
  }
  return `${JSON.stringify({ title: `${type.name}${type.generic}`, pages }, null, 2)}\n`;
}

function listPages(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listPages(path);
    return entry.name.endsWith('.mdx') ? [path] : [];
  });
}

function frontmatterApi(path) {
  const m = /^---\n([\s\S]*?)\n---/.exec(readFileSync(path, 'utf8'));
  return m && /^api:\s*['"]?([\w.]+)['"]?\s*$/m.exec(m[1])?.[1];
}

function quote(value) {
  return /[<>:#{}[\],&*?|'"%@`]/.test(value) ? JSON.stringify(value) : value;
}

// -------------------------------------------------------------------- main

const api = build();
const commit = git('rev-parse', '--short', 'HEAD').trim();
const dirty = git('status', '--porcelain', '--', API_DIR).trim().length > 0;
const output = `${JSON.stringify({ source: { commit, dirty }, ...api }, null, 2)}\n`;

const pages = expectedPages(api);
const missing = [...pages.keys()].filter((p) => !existsSync(p));
const known = new Set([...pages.values()].map((p) => p.api));
const orphans = listPages(REFERENCE_DIR).filter((p) => {
  const key = frontmatterApi(p);
  return key && !known.has(key);
});
const rootMeta = JSON.parse(readFileSync(join(REFERENCE_DIR, 'meta.json'), 'utf8'));
const unlisted = api.types.filter((t) => !rootMeta.pages.includes(t.slug)).map((t) => t.slug);
const staleMeta = api.types.filter(
  (t) => t.memberPages && readFileSafe(join(REFERENCE_DIR, t.slug, 'meta.json')) !== folderMeta(t),
);

function readFileSafe(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

const show = (p) => relative(root, p);

if (check) {
  const current = existsSync(OUTPUT) ? JSON.parse(readFileSync(OUTPUT, 'utf8')) : {};
  const problems = [];
  if (JSON.stringify({ ...current, source: undefined }) !== JSON.stringify({ ...JSON.parse(output), source: undefined }))
    problems.push(`${show(OUTPUT)} does not match ${relative(root, modDir)} at ${commit}${dirty ? ' (uncommitted changes)' : ''}.`);
  for (const p of missing) problems.push(`Missing page: ${show(p)}`);
  for (const p of orphans) problems.push(`Page for a member the API no longer has: ${show(p)}`);
  for (const t of staleMeta) problems.push(`Out of date: ${show(join(REFERENCE_DIR, t.slug, 'meta.json'))}`);
  for (const slug of unlisted) problems.push(`Not listed in content/docs/reference/meta.json: ${slug}`);
  if (problems.length) {
    console.error(`${problems.join('\n')}\nRun npm run api:sync.`);
    process.exit(1);
  }
  console.log(`API reference is up to date with cairnmp-mod ${commit} (API ${api.version}).`);
} else {
  mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, output);
  for (const path of missing) {
    const page = pages.get(path);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `---\ntitle: ${quote(page.title)}\napi: ${page.api}\n---\n`);
  }
  for (const type of staleMeta) writeFileSync(join(REFERENCE_DIR, type.slug, 'meta.json'), folderMeta(type));
  const members = api.types.reduce((n, t) => n + t.members.length, 0);
  console.log(`Wrote ${show(OUTPUT)}: ${api.types.length} types, ${members} members, API ${api.version}, cairnmp-mod ${commit}${dirty ? ' (uncommitted changes)' : ''}.`);
  if (missing.length) console.log(`Created ${missing.length} page(s):\n${missing.map((p) => `  ${show(p)}`).join('\n')}`);
  for (const p of orphans) console.warn(`Page for a member the API no longer has: ${show(p)}`);
  for (const slug of unlisted) console.warn(`Add "${slug}" to content/docs/reference/meta.json.`);
}
