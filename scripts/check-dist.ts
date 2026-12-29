import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { parse, type DefaultTreeAdapterTypes as HTML } from 'parse5';
import { parseDataset } from '../src/lib/schema.ts';

const data = parseDataset(JSON.parse(readFileSync('data/public.json', 'utf8')));
const base = new URL('https://elymas.github.io/business-finder/');
const files = new Set(
  readdirSync('dist', { recursive: true, withFileTypes: true }).flatMap((f) => {
    assert.ok(!f.isSymbolicLink(), 'symlink in output');
    if (f.isDirectory()) return [];
    const path = join(f.parentPath, f.name)
      .replaceAll('\\', '/')
      .replace(/^dist\//, '');
    assert.match(path, /\.(html|js|css|xml|txt|woff2|webp|svg)$/);
    return [path];
  }),
);
const pages = [...files].filter((path) => path.endsWith('.html'));
const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
const feed = readFileSync('dist/feed.xml', 'utf8');
assert.equal(pages.length, 5 + data.cards.length + data.reports.length, 'unexpected route count');
for (const c of data.cards) assert.ok(files.has(`ideas/${c.slug}/index.html`), c.slug);
for (const r of data.reports) {
  const path = `reports/${r.week}/`;
  assert.ok(files.has(path + 'index.html'), r.week);
  assert.ok(feed.includes(new URL(path, base).href), 'missing RSS item');
}
const fragmentChecks: { from: string; page: string; hash: string }[] = [];
const pageIds = new Map<string, Set<string>>();
let linkCount = 0;
function checkLink(raw: string, from: string) {
  if (raw.startsWith('data:') && from.endsWith('.css')) return;
  const url = new URL(raw, new URL(from.replace(/index\.html$/, ''), base));
  assert.equal(url.protocol, 'https:', from);
  if (url.origin !== base.origin) return;
  assert.ok(url.pathname.startsWith(base.pathname), `${from} · base path missing · ${raw}`);
  const path =
    decodeURIComponent(url.pathname.slice(base.pathname.length)) +
    (url.pathname.endsWith('/') ? 'index.html' : '');
  assert.ok(files.has(path), `${from} · missing ${path}`);
  linkCount++;
  if (url.hash) fragmentChecks.push({ from, page: path, hash: decodeURIComponent(url.hash.slice(1)) });
}

for (const path of files) {
  if (!/\.(html|js|css|xml)$/.test(path)) continue;
  const text = readFileSync(join('dist', path), 'utf8');
  assert.doesNotMatch(
    text,
    /bf:human|bf:machine|\/Users\/|config\.local\.yaml|business-finder-inbox|창업자 접근성|\/private\/|SHA256:|항목 ID:|분석 호출 수:|(?:ghp_|github_pat_|sk-ant-)[\w-]{8,}/i,
  );
  if (path.endsWith('.css')) {
    for (const m of text.matchAll(/url\(['"]?([^"')]+)['"]?\)/g)) checkLink(m[1], path);
    continue;
  }
  if (!path.endsWith('.html')) continue;
  const ids = new Set<string>();
  pageIds.set(path, ids);
  let h1 = 0;
  let title = 0;
  let canonical = false;
  let articles = 0;
  const visit = (node: HTML.Node) => {
    if ('tagName' in node) {
      const attrs = Object.fromEntries(node.attrs.map((a) => [a.name, a.value]));
      if (attrs.id) {
        assert.ok(!ids.has(attrs.id), `duplicate id · ${path} · ${attrs.id}`);
        ids.add(attrs.id);
      }
      if (node.tagName === 'h1') h1++;
      if (node.tagName === 'title') title++;
      if (node.tagName === 'article') articles++;
      if (node.tagName === 'img')
        assert.ok('alt' in attrs && attrs.width && attrs.height, `image dimensions or alt · ${path}`);
      if (attrs.rel === 'canonical') {
        assert.equal(attrs.href, new URL(path.replace(/index\.html$/, ''), base).href, path);
        canonical = true;
      }
      for (const attr of ['href', 'src']) if (attrs[attr]) checkLink(attrs[attr], path);
      if (attrs.property === 'og:image') checkLink(attrs.content, path);
      if (node.tagName === 'a' && attrs.target === '_blank') assert.ok(attrs.rel?.includes('noopener'));
    }
    if ('childNodes' in node) node.childNodes.forEach(visit);
  };
  visit(parse(text));
  assert.ok(h1 === 1 && title === 1 && canonical, `title or canonical · ${path}`);
  if (path === 'index.html') assert.equal(articles, data.cards.length, 'home page card count');
  if (path !== '404.html' && path !== 'saved/index.html')
    assert.ok(
      sitemap.includes(`<loc>${new URL(path.replace(/index\.html$/, ''), base).href}</loc>`),
      `sitemap · ${path}`,
    );
}
for (const { from, page, hash } of fragmentChecks) {
  assert.ok(pageIds.get(page)?.has(hash), `${from} · missing #${hash} in ${page}`);
}
console.log(
  `Verified ${pages.length} HTML pages, ${linkCount} internal links and assets, ${fragmentChecks.length} fragments, sitemap and RSS.`,
);
