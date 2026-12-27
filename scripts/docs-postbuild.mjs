// Runs after TypeDoc (npm run build-docs).
// 1. Adds banners for the guide and the Knowledge Viewer at the top of docs/index.html,
//    so the links survive every regeneration of the API docs.
// 2. Links the names written in the README to their API pages.
// 3. Removes stale Knowledge Viewer bundles: hashed main-*.js / styles-*.css
//    that docs/knowledge/index.html no longer references, and leftovers of an
//    old viewer export at the docs root.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DocsLinks } from './docs-links.mjs';

const DOCS = 'docs';
const KNOWLEDGE = join(DOCS, 'knowledge');
const BUNDLE = /^(main|styles|polyfills|chunk)-[A-Z0-9]+\.(js|css)$/;

const banner = ({ id, href, icon, title, text, colors }) => `<a id="${id}" href="${href}" style="display:flex;align-items:center;gap:14px;margin:0 0 16px;padding:14px 18px;border-radius:10px;text-decoration:none;color:#fff;background:linear-gradient(135deg,${colors})">`
  + `<span style="font-size:30px;line-height:1" aria-hidden="true">${icon}</span>`
  + `<span style="display:flex;flex-direction:column"><strong style="font-size:17px">${title}</strong>`
  + `<span style="opacity:.9;font-size:13px">${text}</span></span>`
  + `<span style="margin-left:auto;font-size:22px" aria-hidden="true">→</span></a>`;

const BANNERS = [
  { id: 'guide-banner', href: 'guide/index.html', icon: '📖', title: 'Guide', colors: '#0f766e,#0369a1',
    text: 'How to make a game with the engine, step by step, with examples that run' },
  { id: 'playground-banner', href: 'playground/index.html', icon: '🎮', title: 'Playground', colors: '#b45309,#be185d',
    text: 'Interactive 3D demo scenes running the engine live in your browser' },
  { id: 'knowledge-viewer-banner', href: 'knowledge/index.html', icon: '🧠', title: 'Knowledge Viewer', colors: '#5b3df5,#0369a1',
    text: "Explore the engine's code as an interactive 3D graph: folders, files and how they depend on each other" },
];

function addBanners() {
  const file = join(DOCS, 'index.html');
  if (!existsSync(file)) return console.warn(`[docs-postbuild] ${file} not found, banners skipped`);
  let html = readFileSync(file, 'utf8');
  for (const { id } of BANNERS) html = html.replace(new RegExp(`<a id="${id}"[\s\S]*?</a>`), '');
  const anchor = '<div class="tsd-panel tsd-typography">';
  if (!html.includes(anchor)) return console.warn('[docs-postbuild] TypeDoc content panel not found, banners skipped');
  writeFileSync(file, html.replace(anchor, () => BANNERS.map(banner).join('') + anchor));
  console.log('[docs-postbuild] banners added to docs/index.html');
}

function removeStaleBundles() {
  const removed = [];
  // Old viewer export at the docs root (TypeDoc writes no hashed bundles nor data.json there).
  for (const name of readdirSync(DOCS)) {
    if (BUNDLE.test(name) || name === 'data.json') {
      rmSync(join(DOCS, name));
      removed.push(join(DOCS, name));
    }
  }
  const viewerIndex = join(KNOWLEDGE, 'index.html');
  if (existsSync(viewerIndex)) {
    const html = readFileSync(viewerIndex, 'utf8');
    for (const name of readdirSync(KNOWLEDGE)) {
      if (BUNDLE.test(name) && !html.includes(name)) {
        rmSync(join(KNOWLEDGE, name));
        removed.push(join(KNOWLEDGE, name));
      }
    }
  }
  if (removed.length) console.log(`[docs-postbuild] removed stale files: ${removed.join(', ')}`);
}

addBanners();
console.log(`[docs-postbuild] ${new DocsLinks(DOCS).link('index.html', '')} names linked to their API pages`);
removeStaleBundles();
