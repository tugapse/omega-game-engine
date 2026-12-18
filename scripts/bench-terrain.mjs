// Measures the terrain scenes of bench/terrain in headless Chrome.
//   npm run bench:terrain                        every scene
//   npm run bench:terrain -- walk props          some of them
//   npm run bench:terrain -- --frames 60         longer, steadier
//   npm run bench:terrain -- --shots <folder>    keeps a picture of each
// The draws are those of a frame with the camera still: no `shadows` there means
// the shadow maps were reused. Times are medians; compare two versions on the same machine, one after the
// other, with nothing else using the GPU.
import * as esbuild from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBrowser } from './bench-browser.mjs';

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const frames = Number(option('frames') ?? 30), shots = option('shots');
const root = fileURLToPath(new URL('..', import.meta.url));

const context = await esbuild.context({
  absWorkingDir: root, entryPoints: ['bench/terrain/main.ts'], outfile: 'bench/terrain/main.js', write: false, bundle: true, format: 'esm', target: 'es2020', logLevel: 'error',
});
let browser;
try {
  const { port } = await context.serve({ servedir: 'bench/terrain', host: '127.0.0.1' });
  browser = await startBrowser();
  const url = `http://127.0.0.1:${port}/`;
  const ready = 'for (let i = 0; !window.bench && i < 100; i++) await new Promise((r) => setTimeout(r, 100)); if (!window.bench) throw new Error("The page did not load.");';
  const first = await browser.open(url);
  const known = await first.run(`${ready} return bench.scenes`);
  await first.dispose();
  const unknown = args.filter((a) => !known.includes(a));
  if (unknown.length) throw new Error(`No scene called ${unknown.join(', ')}: there are ${known.join(', ')}.`);
  console.log('scene     CPU ms  GPU ms  GL calls  draws (k triangles) by kind');
  for (const name of args.length ? args : known) {
    const page = await browser.open(url); // a new page each: nothing left over from the one before
    const r = await page.run(`${ready} return bench.run(${JSON.stringify(name)}, ${frames})`);
    await page.dispose();
    const groups = r.groups.map((g) => `${g.name} ${g.draws} (${Math.round(g.triangles / 1000)})`).join(', ');
    console.log(`${name.padEnd(8)} ${String(r.cpu).padStart(7)} ${String(r.gpu ?? '-').padStart(7)} ${String(r.calls).padStart(9)}  ${groups}${r.error ? `  GL error ${r.error}` : ''}`);
    if (shots) {
      mkdirSync(shots, { recursive: true });
      writeFileSync(join(shots, `${name}.jpg`), Buffer.from(r.picture.split(',')[1], 'base64'));
    }
  }
} finally {
  await browser?.close();
  await context.dispose();
}
