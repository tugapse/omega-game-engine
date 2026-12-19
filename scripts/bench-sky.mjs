// Measures and draws the sky of bench/sky in headless Chrome.
//   npm run bench:sky                       times, and jumps along a day
//   npm run bench:sky -- --shots sky.png    and a picture of several hours
//   npm run bench:sky -- --shots sky.png --atmosphere --clouds    or of its clouds, or --night
//   npm run bench:sky -- --shots sky.png --panorama    of a made .hdr, or --png
//   npm run bench:sky -- --atmosphere       of a sky with an atmosphere, with --volume for clouds that have one --rays for the sun's and --tiling 0.2 for smaller clouds
// Times are whole frames at 1920x1080 with the sky filling the view: take "no
// sky" from the others. Compare two versions on the same machine, one after
// the other, with nothing else using the GPU.
import * as esbuild from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startBrowser } from './bench-browser.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : undefined;
const panorama = args.includes('--panorama') ? 'hdr' : args.includes('--png') ? 'png' : '';
const root = process.env.ENGINE ?? fileURLToPath(new URL('..', import.meta.url)); // another copy of the engine, to compare

const context = await esbuild.context({
  absWorkingDir: root, entryPoints: ['bench/sky/main.ts'], outfile: 'bench/sky/main.js', write: false, bundle: true, format: 'esm', target: 'es2020', logLevel: 'error',
});
let browser;
try {
  const { port } = await context.serve({ servedir: 'bench/sky', host: '127.0.0.1' });
  browser = await startBrowser();
  const page = await browser.open(`http://127.0.0.1:${port}/`);
  await page.run('for (let i = 0; !window.bench && i < 100; i++) await new Promise((r) => setTimeout(r, 100)); await bench.start(' + args.includes('--atmosphere') + `, '${panorama}', ${args.includes('--volume')}, ${args.includes('--rays') ? 1 : 0}, ${args.includes('--tiling') ? +args[args.indexOf('--tiling') + 1] : 0.05})`);
  if (shots) writeFileSync(shots, Buffer.from((await page.run(`return bench.shots('${args.includes('--clouds') ? 'clouds' : args.includes('--night') ? 'night' : panorama ? 'panorama' : ''}')`)).split(',')[1], 'base64'));
  console.table(await page.run('return bench.cost(40)'));
  console.log('Biggest changes between steps of 0.01 h:');
  console.table(await page.run('return bench.day(0.01)'));
  for (const error of await page.run('return bench.error()')) console.log(`Error: ${error.slice(0, 600)}`);
  await page.dispose();
} finally {
  await browser?.close();
  await context.dispose();
}
