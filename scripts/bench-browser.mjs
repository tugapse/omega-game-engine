// A headless Chrome of its own, driven over the DevTools protocol without
// dependencies. Closed, with its profile, when the benchmark ends.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Vulkan: the GPU itself, where headless Chrome would draw in software or have no WebGL2.
const FLAGS = ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist',
  '--enable-webgl-developer-extensions', '--disable-frame-rate-limit', '--disable-gpu-vsync', '--window-size=1650,1000', 'about:blank'];

/** Starts Chrome; `CHROME` names another binary. */
export async function startBrowser() {
  const profile = mkdtempSync(join(tmpdir(), 'omega-bench-'));
  const child = spawn(process.env.CHROME ?? 'google-chrome-stable', [`--user-data-dir=${profile}`, ...FLAGS], { stdio: ['ignore', 'ignore', 'pipe'] });
  const close = async () => {
    const gone = new Promise((r) => child.once('exit', r));
    if (child.exitCode === null && child.kill()) await gone;
    // Its helpers go on writing for a moment after it is gone.
    for (let i = 0; i < 20; i++) {
      try { return rmSync(profile, { recursive: true, force: true }); } catch { await new Promise((r) => setTimeout(r, 150)); }
    }
    console.warn(`Left behind: ${profile}`);
  };
  const port = await new Promise((resolve, reject) => {
    let text = '';
    child.once('error', reject);
    child.once('exit', () => reject(new Error(`Chrome did not start: ${text.slice(-500)}`)));
    child.stderr.on('data', (d) => { text += d; const m = /ws:\/\/[^:]+:(\d+)/.exec(text); if (m) resolve(m[1]); });
  }).catch(async (error) => { await close(); throw error; });

  /** Opens a page; `run` evaluates an async function's body in it. */
  const open = async (url) => {
    const target = await (await fetch(`http://localhost:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json();
    const socket = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map();
    await new Promise((r) => { socket.onopen = r; });
    let id = 0;
    socket.onmessage = ({ data }) => { const m = JSON.parse(data); waiting.get(m.id)?.(m); waiting.delete(m.id); };
    const run = async (body) => {
      const reply = await new Promise((r) => { waiting.set(++id, r); socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true } })); });
      const failed = reply.error?.message ?? reply.result.exceptionDetails?.exception?.description;
      if (failed) throw new Error(failed);
      return reply.result.result.value;
    };
    const dispose = async () => { await fetch(`http://localhost:${port}/json/close/${target.id}`); socket.close(); };
    // The tab starts blank and then goes to the page: only what runs there lasts.
    for (let i = 0; i < 100; i++) {
      const there = await run(`return location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`).catch(() => false);
      if (there) return { run, dispose };
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`${url} did not load.`);
  };
  return { open, close };
}
