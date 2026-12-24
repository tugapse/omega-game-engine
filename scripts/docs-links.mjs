/** Links the names the guide and the README write in `code` to their pages in the API docs. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const KINDS = ['classes', 'interfaces', 'enums', 'types', 'functions', 'variables'];
const NAME = /<code>([A-Z]\w+|@\w+)(\.\w+)?(\([^<]*\))?<\/code>/g;
/** What must stay as it is: code blocks, links and headings. */
const APART = /(<pre>[\s\S]*?<\/pre>|<a [\s\S]*?<\/a>|<h[1-6][\s\S]*?<\/h[1-6]>)/;

export class DocsLinks {
  constructor(docs) {
    this.docs = docs;
    this.pages = new Map();
    for (const kind of KINDS) {
      if (!existsSync(join(docs, kind))) continue;
      for (const file of readdirSync(join(docs, kind))) {
        const name = file.replace(/\.html$/, '').split('.').pop();
        if (!this.pages.has(name)) this.pages.set(name, `${kind}/${file}`);
      }
    }
  }

  /** The page of a name, at its member when it has one. */
  target(name, member) {
    const page = this.pages.get(name.replace('@', ''));
    if (!page) return null;
    const id = member?.slice(1).toLowerCase();
    return id && readFileSync(join(this.docs, page), 'utf8').includes(`id="${id}"`) ? `${page}#${id}` : page;
  }

  link(file, root) {
    const path = join(this.docs, file);
    const [head, ...body] = readFileSync(path, 'utf8').split(/(?=<div class="tsd-panel tsd-typography">)/);
    let count = 0;
    const text = body.join('').split(APART).map((part, i) => (i % 2 ? part : part.replace(NAME, (code, name, member) => {
      const page = this.target(name, member);
      if (page) count++;
      return page ? `<a href="${root}${page}">${code}</a>` : code;
    }))).join('');
    writeFileSync(path, head + text);
    return count;
  }

  /** The home page and every page of the guide. */
  all() {
    const guide = readdirSync(join(this.docs, 'documents'));
    return this.link('index.html', '') + guide.reduce((sum, file) => sum + this.link(`documents/${file}`, '../'), 0);
  }
}
