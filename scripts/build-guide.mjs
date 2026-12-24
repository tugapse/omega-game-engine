#!/usr/bin/env node
/**
 * Builds the guide's site: guide/ -> docs/guide/, which GitHub Pages serves from `master`.
 * It needs neither TypeDoc nor a new version: change a page, run this, and take docs/guide to `master`.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DocsLinks } from './docs-links.mjs';
import { renderMarkdown } from './guide/markdown.mjs';
import { indexHtml, pageHtml } from './guide/page-html.mjs';
import { GUIDE, guideGroups } from './guide/pages.mjs';

const OUT = join('docs', 'guide');
const links = new DocsLinks('docs');
const reference = (name, member) => {
  const page = links.target(name, member);
  return page && `../${page}`;
};

const groups = guideGroups().map(({ title, pages }) => ({
  title, pages: pages.map((id) => ({ id, ...renderMarkdown(readFileSync(join(GUIDE, `${id}.md`), 'utf8'), reference) })),
}));
const pages = groups.flatMap((group) => group.pages);

const problems = pages.flatMap((page) => page.links.flatMap((href) => {
  const [file, anchor] = href.split('#');
  const target = file ? pages.find((p) => `${p.id}.md` === file) : page;
  if (!target) return [`${page.id}: links to "${href}", which is not a page`];
  return anchor && !target.headings.some((h) => h.anchor === anchor) ? [`${page.id}: "${href}" has no such section`] : [];
}));
if (problems.length) {
  for (const problem of problems) console.error(`guide: ${problem}`);
  process.exit(1);
}

const files = {
  'guide.css': readFileSync(join(GUIDE, 'site/guide.css'), 'utf8'),
  'guide.js': readFileSync(join(GUIDE, 'site/guide.js'), 'utf8'),
  'search.json': JSON.stringify(pages.flatMap((page) => page.sections.map((s) => ({ page: page.id, title: page.title, ...s })))),
};
const stamp = createHash('sha256').update(Object.values(files).join()).digest('hex').slice(0, 10);
pages.forEach((page, i) => (files[`${page.id}.html`] = pageHtml({ page, groups, previous: pages[i - 1], next: pages[i + 1], stamp })));
files['index.html'] = indexHtml(pages[0].id);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [name, content] of Object.entries(files)) writeFileSync(join(OUT, name), content);
console.log(`guide: ${pages.length} pages in ${OUT}, ${pages.reduce((sum, p) => sum + p.names, 0)} names linked to the API reference`);
