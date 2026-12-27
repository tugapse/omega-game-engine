#!/usr/bin/env node
/**
 * Builds the interactive playground into docs/playground/ for GitHub Pages.
 * Bundles playground/src/main.ts without the dev live-reload banner and copies
 * playground/index.html with a cache-busted script reference.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as esbuild from 'esbuild';

const OUT = join('docs', 'playground');
const BUNDLE = join(OUT, 'main.js');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

await esbuild.build({
  entryPoints: ['playground/src/main.ts'],
  outfile: BUNDLE,
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2020',
  logLevel: 'warning',
});

const stamp = createHash('sha256').update(readFileSync(BUNDLE)).digest('hex').slice(0, 10);
const html = readFileSync(join('playground', 'index.html'), 'utf8')
  .replace('src="build/main.js"', `src="main.js?v=${stamp}"`);
writeFileSync(join(OUT, 'index.html'), html);

const mb = (statSync(BUNDLE).size / (1024 * 1024)).toFixed(2);
console.log(`playground: built ${OUT} (main.js ${mb} MB)`);
