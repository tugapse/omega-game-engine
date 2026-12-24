// Runs every page of the guide in a real Chrome, on the engine's source, and
// keeps a picture of each:
//   node scripts/run-guide.mjs [page…]
// CHROME_BIN: the browser. GUIDE_MODEL: an animated .fbx for the pages that load one.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as esbuild from 'esbuild';
import { standInFor } from './guide/stand-ins.mjs';
import { guideFiles, readPage, runnable } from './guide/pages.mjs';

const OUT = join('node_modules', '.cache', 'guide-pictures');
const PROFILES = mkdtempSync(join(tmpdir(), 'omega-guide-'));
const SECONDS = 30;
/** Said rightly: the stand-in files are not the ones the examples name. */
const EXPECTED = /no clip "(Idle|Run|Jump)"|cdn\.example\.com|textures\/crate\.png/;

async function bundle(page, first) {
  const { outputFiles } = await esbuild.build({
    stdin: { contents: runnable(page, first), loader: 'ts', resolveDir: resolve('.') },
    bundle: true, write: false, format: 'esm', target: 'es2022', logLevel: 'silent',
    alias: { 'omega-game-engine': resolve('src/index.ts') },
    tsconfigRaw: { compilerOptions: { target: 'es2022', useDefineForClassFields: true } },
  });
  return outputFiles[0].text;
}

/** Serves the pages' programs, and hands over what each one reports. */
function serve(programs, onReport) {
  const server = createServer((request, response) => {
    const name = decodeURIComponent(request.url.split('?')[0].slice(1));
    if (request.method === 'POST') {
      let body = '';
      request.on('data', (part) => (body += part));
      request.on('end', () => { response.end(); onReport(name, JSON.parse(body)); });
      return;
    }
    if (programs.has(name)) {
      response.setHeader('Content-Type', 'text/html');
      response.end(`<!DOCTYPE html><meta charset="utf-8"><title>${name}</title><canvas style="width:640px;height:360px" width="640" height="360"></canvas><script type="module">${programs.get(name).replaceAll('</script', '<\\/script')}</script>`);
      return;
    }
    const file = standInFor(name);
    if (!file) response.statusCode = 404;
    response.end(file ?? '');
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

/** Opens one page in a Chrome of its own, until it reports. */
function visit(url, reported) {
  const profile = mkdtempSync(join(PROFILES, 'chrome-'));
  const chrome = spawn(process.env.CHROME_BIN ?? 'google-chrome', [
    '--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', url,
  ], { stdio: 'ignore' });
  const late = new Promise((done) => setTimeout(done, SECONDS * 1000, { errors: [`no answer in ${SECONDS} s`] }).unref());
  return Promise.race([reported, late]).finally(() => chrome.kill());
}

const wanted = process.argv.slice(2);
const all = guideFiles().map(readPage);
const pages = all.filter((page) => !wanted.length || wanted.includes(page.name));
const programs = new Map(await Promise.all(pages.map(async (page) => [page.name, await bundle(page, all[0])])));
const waiting = new Map(pages.map((page) => [page.name, Promise.withResolvers()]));
const server = await serve(programs, (name, report) => waiting.get(name)?.resolve(report));
mkdirSync(OUT, { recursive: true });

let failed = 0;
const queue = [...pages];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let page = queue.shift(); page; page = queue.shift()) {
    const { errors: said, picture } = await visit(`http://127.0.0.1:${server.address().port}/${page.name}`, waiting.get(page.name).promise);
    const errors = said.filter((error) => !EXPECTED.test(error));
    if (picture) writeFileSync(join(OUT, `${page.name}.png`), Buffer.from(picture.split(',')[1], 'base64'));
    if (errors.length) failed++;
    console.log(errors.length ? `✗ ${page.name}\n    ${errors.join('\n    ')}` : `✓ ${page.name}`);
  }
}));
server.close();
console.log(`${pages.length - failed} of ${pages.length} pages ran. Pictures: ${OUT}`);
process.exitCode = failed ? 1 : 0;
// Chrome's processes let go of their files a moment after it closes.
setTimeout(() => rmSync(PROFILES, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }), 500);
