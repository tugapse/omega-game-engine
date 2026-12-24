/** Turns a page of the guide into HTML, and into the sections the search looks in. */
import { Marked } from 'marked';
import { createHighlighter } from 'shiki';

const THEMES = { light: 'github-light', dark: 'github-dark' };
const LANGUAGES = ['ts', 'html', 'bash', 'json', 'glsl'];
const highlighter = await createHighlighter({ themes: Object.values(THEMES), langs: LANGUAGES });

export const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const plain = (html) =>
  html.replace(/<\/?(?:a|b|code|em|strong)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const anchorOf = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** `Name`, `Name.member` or `Name.member(…)`, which may have a page in the API's reference. */
const NAME = /^([A-Z]\w+|@\w+)(\.\w+)?(\([^)]*\))?$/;

/**
 * @param {string} markdown
 * @param {(name: string, member?: string) => string | null} reference The address of a name in the API's reference.
 */
export function renderMarkdown(markdown, reference) {
  const page = { title: '', summary: '', headings: [], links: [], sections: [], names: 0 };
  /** Inside a link or a heading, which are links already. */
  let inLink = false;
  const inside = (parser, tokens) => {
    const before = inLink;
    inLink = true;
    try { return parser.parseInline(tokens); } finally { inLink = before; }
  };
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = inside(this.parser, tokens);
        const text = plain(html);
        if (depth === 1) {
          page.title = text;
          return `<h1>${html}</h1>\n`;
        }
        const anchor = anchorOf(text);
        page.headings.push({ level: depth, text, anchor });
        return `<h${depth} id="${anchor}"><a class="anchor" href="#${anchor}">${html}</a></h${depth}>\n`;
      },
      link({ href, tokens }) {
        const html = inside(this.parser, tokens);
        if (/^https?:/.test(href)) return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">${html}</a>`;
        page.links.push(href);
        return `<a href="${escapeHtml(href.replace(/\.md(?=#|$)/, '.html'))}">${html}</a>`;
      },
      codespan({ text }) {
        const code = `<code>${escapeHtml(text)}</code>`;
        const [, name, member] = (!inLink && NAME.exec(text)) || [];
        const address = name && reference(name, member);
        if (!address) return code;
        page.names++;
        return `<a href="${address}">${code}</a>`;
      },
      code({ text, lang }) {
        const language = lang?.split(' ')[0];
        if (!LANGUAGES.includes(language)) return `<pre><code>${escapeHtml(text)}</code></pre>\n`;
        return `${highlighter.codeToHtml(text, { lang: language, themes: THEMES, defaultColor: false })}\n`;
      },
    },
  });
  const html = marked.parse(markdown.replace(/^---\n[\s\S]*?\n---\n/, ''));
  page.summary = plain(/<p>([\s\S]*?)<\/p>/.exec(html)?.[1] ?? '');
  page.sections = sectionsOf(html, page);
  return { ...page, html };
}

function sectionsOf(html, { title, headings }) {
  const parts = html.replace(/<h1>[\s\S]*?<\/h1>/, '').split(/<h[2-6] id="([^"]+)">[\s\S]*?<\/h[2-6]>/);
  const sections = [{ heading: title, anchor: '', text: plain(parts[0]) }];
  for (let i = 1; i < parts.length; i += 2) {
    sections.push({ heading: headings.find((h) => h.anchor === parts[i]).text, anchor: parts[i], text: plain(parts[i + 1]) });
  }
  return sections;
}
