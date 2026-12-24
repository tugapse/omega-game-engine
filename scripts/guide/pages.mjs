/** The guide's pages, in their order, and the code in them. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const GUIDE = 'guide';

/** A block of `ts` code. Written as ```ts no-run, it is compiled but not run. */
const BLOCK = /^```ts([^\n]*)\n([\s\S]*?)^```$/gm;

/** The guide's pages by group, as `guide/pages.txt` lists them. */
export function guideGroups() {
  const groups = [];
  for (const line of readFileSync(join(GUIDE, 'pages.txt'), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (line.startsWith(' ')) groups.at(-1).pages.push(line.trim());
    else groups.push({ title: line.trim(), pages: [] });
  }
  return groups;
}

/** The files of the guide, in their order. */
export function guideFiles() {
  return guideGroups().flatMap((group) => group.pages.map((name) => `${GUIDE}/${name}.md`));
}

/** The code of a page: what it has is one module, so a block can use what one before it made. */
export function codeOf(text) {
  return [...text.matchAll(BLOCK)].map(([, info, code]) => ({ code, run: !info.includes('no-run') }));
}

export function readPage(file) {
  const text = readFileSync(file, 'utf8');
  return { file, name: file.split('/').pop().replace('.md', ''), text, blocks: codeOf(text) };
}

const IMPORT = /^import (?:(\w+)|\{([^}]*)\}) from '([^']+)';\n/gm;

/** A page's blocks as one module, each name imported once however many blocks import it. */
export function moduleOf(page, blocks = page.blocks) {
  const imports = new Map();
  const body = blocks.map((block) => block.code.replace(IMPORT, (_all, whole, names, from) => {
    const known = imports.get(from) ?? { whole: null, names: new Set() };
    if (whole) known.whole = whole;
    for (const name of (names ?? '').split(',').map((n) => n.trim()).filter(Boolean)) known.names.add(name);
    imports.set(from, known);
    return '';
  })).join('\n');
  const lines = [...imports].map(([from, { whole, names }]) => {
    const parts = [whole, names.size && `{ ${[...names].join(', ')} }`].filter(Boolean);
    return `import ${parts.join(', ')} from '${from}';`;
  });
  return `${lines.join('\n')}\n${body}`;
}

export const contextFile = join('tests', 'guide', 'context.d.ts');

/** After the example: a second of frames, then what went wrong and a picture. */
const REPORT = `
const __wait = (ms) => new Promise((done) => setTimeout(done, ms));
await __wait(1500);
engine.render();
const __picture = canvas.toDataURL('image/png');
await fetch(location.pathname, { method: 'POST', body: JSON.stringify({ errors: __errors, picture: __picture }) });`;

const LISTEN = `
const __errors = [];
const __note = (error) => __errors.push(String(error?.stack ?? error).slice(0, 600));
addEventListener('error', (event) => __note(event.error ?? event.message));
addEventListener('unhandledrejection', (event) => __note(event.reason));
for (const kind of ['error', 'warn']) console[kind] = (...said) => __note(said.map((s) => s?.stack ?? s).join(' '));`;

/** A page as a program of its own, after that of the first page, which the others take for granted. */
export function runnable(page, first) {
  const blocks = page.blocks.filter((block) => block.run);
  const module = moduleOf(null, page === first ? blocks : [first.blocks[0], { code: 'await (async () => {//page' }, ...blocks, { code: '})().catch(__note);' }]);
  const [setup, rest = ''] = module.split('//page');
  return `${setup}${rest.replace(/^export /gm, '')}${REPORT}`.replace("\nconst canvas", `${LISTEN}\nconst canvas`);
}
