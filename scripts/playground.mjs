// The playground: demo scenes that run the engine straight from src/, to try
// changes without another project. `npm run playground` serves it with
// esbuild and reloads the page on every save.
//   npm run playground            http://localhost:8800
//   PORT=9000 npm run playground  another port
import * as esbuild from 'esbuild';

const port = Number(process.env.PORT ?? 8800);
const ctx = await esbuild.context({
  entryPoints: ['playground/src/main.ts'],
  outfile: 'playground/build/main.js',
  bundle: true,
  format: 'esm',
  sourcemap: true,
  target: 'es2020',
  logLevel: 'info',
  // A line the page listens to: reload once the new build is ready.
  banner: { js: "new EventSource('/esbuild').addEventListener('change', () => location.reload());" },
});
await ctx.watch();
const { port: actual } = await ctx.serve({ servedir: 'playground', port });
console.log(`\n  Omega playground: http://localhost:${actual}\n`);
