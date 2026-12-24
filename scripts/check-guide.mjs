// Checks the guide and the README against the engine's source:
//   node scripts/check-guide.mjs
// Their TypeScript compiles, and every `Name` or `Name.member` they write is in the engine.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { contextFile, guideFiles, moduleOf, readPage } from './guide/pages.mjs';

const WORK = join('node_modules', '.cache', 'guide');
const INLINE = /`([A-Z]\w+)(?:\.(\w+))?(?:\([^`]*\))?`/g;
/** Names of the web, of TypeScript or of files, not of the engine. */
const OTHERS = /^(DemoScene|CameraBlock|LightsBlock|ShadowsBlock|KeyboardEvent|AudioContext|Mixamo|RAPIER|GLSL|[A-Z0-9]+(_\w+)*)$/;

function compile(pages) {
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(WORK, { recursive: true });
  const files = pages.map((page) => {
    const file = resolve(WORK, `${page.name}.ts`);
    writeFileSync(file, `${moduleOf(page)}\nexport {};\n`);
    return file;
  });
  const program = ts.createProgram([...files, resolve(contextFile)], {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.esnext.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], strict: true, noImplicitOverride: true, noEmit: true, skipLibCheck: true,
    esModuleInterop: true, types: [], paths: { 'omega-game-engine': [resolve('src/index.ts')] },
  });
  const errors = files.flatMap((file) => ts.getPreEmitDiagnostics(program, program.getSourceFile(file))).map((d) => {
    const { line } = d.file.getLineAndCharacterOfPosition(d.start);
    return `${d.file.fileName.split('/').pop()}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}\n    ${d.file.text.split('\n')[line].trim()}`;
  });
  return { program, errors };
}

/** What the engine exports, by name. */
function exportsOf(program) {
  const checker = program.getTypeChecker();
  const names = new Map(checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(resolve('src/index.ts')))).map((s) => [s.name, s]));
  const has = (name, member) => {
    let symbol = names.get(name);
    if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    const types = [checker.getDeclaredTypeOfSymbol(symbol), checker.getTypeOfSymbol(symbol)];
    return types.some((type) => checker.getPropertyOfType(type, member));
  };
  return { names, has };
}

function wrongNames(page, { names, has }) {
  const prose = page.text.replace(/^```[\s\S]*?^```$/gm, '');
  const wrong = [];
  for (const [text, name, member] of prose.matchAll(INLINE)) {
    if (OTHERS.test(name) && !names.has(name)) continue;
    // A script or an entity the page itself makes.
    if (page.blocks.some((block) => new RegExp(`(class|interface|'|")\\s*${name}\\b`).test(block.code)) && !names.has(name)) continue;
    if (!names.has(name)) wrong.push(`${page.file}: ${text} is not in the engine`);
    else if (member && !has(name, member)) wrong.push(`${page.file}: ${name} has no ${member}`);
  }
  return wrong;
}

// The README's code is read together with the first page, whose program it repeats.
const pages = [...guideFiles(), 'README.md'].map(readPage);
const { program, errors } = compile(pages);
const engine = exportsOf(program);
const problems = [...errors, ...pages.flatMap((page) => wrongNames(page, engine))];
rmSync(WORK, { recursive: true, force: true });
for (const problem of problems) console.error(problem);
console.log(`guide: ${pages.length} pages, ${pages.reduce((sum, page) => sum + page.blocks.length, 0)} examples, ${problems.length} problems`);
process.exitCode = problems.length ? 1 : 0;
