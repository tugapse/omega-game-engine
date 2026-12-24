/** The HTML around a page of the guide: contents on the left, the page, what is on it on the right. */
import { escapeHtml } from './markdown.mjs';

const ICON = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90' fill='%2382aaff'>Ω</text></svg>";

export function pageHtml({ page, groups, previous, next, stamp }) {
  const link = (to, label, css) => to
    ? `<a class="${css}" href="${to.id}.html"><small>${label}</small>${escapeHtml(to.title)}</a>` : '<span></span>';
  const contents = groups.map((group) => `
      <h2>${escapeHtml(group.title)}</h2>
      <ul>${group.pages.map((p) => `
        <li><a href="${p.id}.html"${p.id === page.id ? ' aria-current="page"' : ''}>${escapeHtml(p.title)}</a></li>`).join('')}
      </ul>`).join('');
  const onPage = page.headings.filter((h) => h.level === 2);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(page.title)} · Omega Game Engine guide</title>
  <meta name="description" content="${escapeHtml(page.summary)}">
  <link rel="icon" href="${ICON}">
  <link rel="stylesheet" href="guide.css?v=${stamp}">
  <script src="guide.js?v=${stamp}" defer></script>
</head>
<body data-search="search.json?v=${stamp}">
  <header>
    <button type="button" class="menu" aria-expanded="false" aria-controls="contents" title="Contents">☰</button>
    <a class="brand" href="index.html">Ω <span>Engine guide</span></a>
    <div class="search" role="search">
      <input type="search" placeholder="Search the guide" aria-label="Search the guide" autocomplete="off">
      <div class="results" hidden></div>
    </div>
    <nav class="more"><a href="../index.html">API reference</a><a href="../knowledge/index.html">Knowledge</a></nav>
  </header>
  <nav class="contents" id="contents">${contents}
  </nav>
  <main>
    <article>
${page.html}    </article>
    <nav class="around">${link(previous, 'Previous', 'previous')}${link(next, 'Next', 'next')}</nav>
  </main>
  <aside>${onPage.length > 1 ? `
    <h2>On this page</h2>
    <ul>${onPage.map((h) => `<li><a href="#${h.anchor}">${escapeHtml(h.text)}</a></li>`).join('')}</ul>` : ''}
  </aside>
</body>
</html>
`;
}

/** The guide's address without a page: its first one. */
export const indexHtml = (first) => `<!doctype html>
<meta charset="utf-8">
<title>Omega Game Engine guide</title>
<meta http-equiv="refresh" content="0; url=${first}.html">
<a href="${first}.html">Omega Game Engine guide</a>
`;
