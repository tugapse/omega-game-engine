// Runs after TypeDoc (npm run build-docs).
// 1. Adds a visible Knowledge Viewer banner at the top of docs/index.html,
//    so the link survives every regeneration of the API docs.
// 2. Links the names written in the README and the guide to their API pages.
// 3. Removes stale Knowledge Viewer bundles: hashed main-*.js / styles-*.css
//    that docs/knowledge/index.html no longer references, and leftovers of an
//    old viewer export at the docs root.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DocsLinks } from './docs-links.mjs';

const DOCS = 'docs';
const KNOWLEDGE = join(DOCS, 'knowledge');
const MARKER = 'knowledge-viewer-banner';
const BUNDLE = /^(main|styles|polyfills|chunk)-[A-Z0-9]+\.(js|css)$/;

const BANNER = `<a id="${MARKER}" href="knowledge/index.html" style="display:flex;align-items:center;gap:14px;margin:0 0 24px;padding:14px 18px;border-radius:10px;text-decoration:none;color:#fff;background:linear-gradient(135deg,#5b3df5,#0ea5e9);box-shadow:0 4px 14px rgba(14,165,233,.35)">`
  + `<span style="font-size:30px;line-height:1" aria-hidden="true">🧠</span>`
  + `<span style="display:flex;flex-direction:column"><strong style="font-size:17px">Knowledge Viewer</strong>`
  + `<span style="opacity:.9;font-size:13px">Explore the engine's code as an interactive 3D graph: folders, files and how they depend on each other</span></span>`
  + `<span style="margin-left:auto;font-size:22px" aria-hidden="true">→</span></a>`;

function addBanner() {
  const file = join(DOCS, 'index.html');
  if (!existsSync(file)) return console.warn(`[docs-postbuild] ${file} not found, banner skipped`);
  let html = readFileSync(file, 'utf8');
  html = html.replace(new RegExp(`<a id="${MARKER}"[\\s\\S]*?</a>(?=<div class="tsd-panel tsd-typography">)`), '');
  const anchor = '<div class="tsd-panel tsd-typography">';
  if (!html.includes(anchor)) return console.warn('[docs-postbuild] TypeDoc content panel not found, banner skipped');
  writeFileSync(file, html.replace(anchor, BANNER + anchor));
  console.log('[docs-postbuild] Knowledge Viewer banner added to docs/index.html');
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

addBanner();
console.log(`[docs-postbuild] ${new DocsLinks(DOCS).all()} names linked to their API pages`);
removeStaleBundles();
