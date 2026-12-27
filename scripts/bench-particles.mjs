// Measures particle systems in headless Chrome: 10 000 images, 1 000 trails and 2 000 models.
//   npm run bench:particles                        all of them
//   npm run bench:particles -- models              some of them
//   npm run bench:particles -- --shots <folder>    keeps a picture of each
// Times are medians: the CPU to move them, the CPU to draw them, and the GPU.
import * as esbuild from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBrowser } from './bench-browser.mjs';

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const frames = Number(option('frames') ?? 60), shots = option('shots');
const context = await esbuild.context({
  absWorkingDir: fileURLToPath(new URL('..', import.meta.url)), entryPoints: ['bench/particles/main.ts'], outfile: 'bench/particles/main.js',
  write: false, bundle: true, format: 'esm', target: 'es2020', logLevel: 'error',
});
let browser;
try {
  const { port } = await context.serve({ servedir: 'bench/particles', host: '127.0.0.1' });
  browser = await startBrowser();
  const page = await browser.open(`http://127.0.0.1:${port}/`);
  const known = await page.run('for (let i = 0; !window.bench && i < 100; i++) await new Promise((r) => setTimeout(r, 100)); return bench.scenes');
  const unknown = args.filter((a) => !known.includes(a));
  if (unknown.length) throw new Error(`No scene called ${unknown.join(', ')}: there are ${known.join(', ')}.`);
  console.log('scene      count  move ms  draw ms  GPU ms');
  for (const name of args.length ? args : known) {
    const r = await page.run(`return bench.run(${JSON.stringify(name)}, ${frames})`);
    console.log([name.padEnd(9), String(r.count).padStart(6), String(r.update).padStart(8), String(r.draw).padStart(8), String(r.gpu ?? '-').padStart(7)].join(' ') + (r.error ? `  GL error ${r.error}` : ''));
    if (!shots) continue;
    mkdirSync(shots, { recursive: true });
    writeFileSync(join(shots, `${name}.jpg`), Buffer.from(r.picture.split(',')[1], 'base64'));
  }
} finally {
  await browser?.close();
  await context.dispose();
}
