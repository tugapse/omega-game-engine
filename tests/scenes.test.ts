/** Scenes: changing the running scene by name through a host. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { SceneHost, Scenes } from '../src/managers/scenes';

/** A host whose scenes are ready when the test says so. */
function fakeHost(names = ['A', 'B', 'C']) {
  const waiting = new Map<string, { resolve: () => void; reject: (e: Error) => void }>();
  const made: { name: string; destroy: ReturnType<typeof vi.fn> }[] = [];
  const host = {
    names,
    prepare: vi.fn((name: string) => new Promise<any>((resolve, reject) => {
      const scene = { name, destroy: vi.fn() };
      made.push(scene);
      waiting.set(name, { resolve: () => resolve(scene), reject });
    })),
    activate: vi.fn(),
    failed: vi.fn(),
  };
  return { host: host as typeof host & SceneHost, waiting, made };
}
const tick = () => new Promise((r) => setTimeout(r));

beforeEach(() => Scenes.setHost(null));

describe('Scenes', () => {
  it('needs a host', async () => {
    expect(Scenes.names).toEqual([]);
    await expect(Scenes.load('A')).rejects.toThrow(/no scene host/);
  });

  it('names the scenes there are when asked for another', async () => {
    Scenes.setHost(fakeHost().host);
    await expect(Scenes.load('Z')).rejects.toThrow("no scene called 'Z'. Scenes: A, B, C");
  });

  it('activates a scene once it is prepared', async () => {
    const { host, waiting, made } = fakeHost();
    Scenes.setHost(host, 'A');
    expect(Scenes.current).toBe('A');
    const loading = Scenes.load('B');
    await tick();
    expect(host.activate).not.toHaveBeenCalled();
    expect(Scenes.current).toBe('A');
    waiting.get('B')!.resolve();
    expect(await loading).toBe(true);
    expect(host.activate).toHaveBeenCalledWith('B', made[0]);
    expect(Scenes.current).toBe('B');
  });

  it('a later request replaces the one still loading', async () => {
    const { host, waiting, made } = fakeHost();
    Scenes.setHost(host, 'A');
    const b = Scenes.load('B');
    await tick();
    const skipped = Scenes.load('A');
    const c = Scenes.load('C');
    waiting.get('B')!.resolve();
    expect(await b).toBe(false);
    expect(made[0].destroy).toHaveBeenCalled();
    expect(await skipped).toBe(false);
    await tick();
    waiting.get('C')!.resolve();
    expect(await c).toBe(true);
    // 'A' was never prepared, and only 'C' was shown.
    expect(host.prepare.mock.calls.map((a) => a[0])).toEqual(['B', 'C']);
    expect(host.activate).toHaveBeenCalledTimes(1);
  });

  it('a scene that fails tells the host and leaves the current one', async () => {
    const { host, waiting } = fakeHost();
    Scenes.setHost(host, 'A');
    const loading = Scenes.load('B');
    await tick();
    waiting.get('B')!.reject(new Error('HTTP 404'));
    await expect(loading).rejects.toThrow('HTTP 404');
    expect(host.failed).toHaveBeenCalledTimes(1);
    expect(Scenes.current).toBe('A');
    const again = Scenes.load('C');
    await tick();
    waiting.get('C')!.resolve();
    expect(await again).toBe(true);
  });

  it('drops what was loading when the host goes', async () => {
    const { host, waiting, made } = fakeHost();
    Scenes.setHost(host, 'A');
    const loading = Scenes.load('B');
    await tick();
    Scenes.setHost(null);
    waiting.get('B')!.resolve();
    expect(await loading).toBe(false);
    expect(made[0].destroy).toHaveBeenCalled();
    expect(host.activate).not.toHaveBeenCalled();
    expect(Scenes.current).toBeNull();
  });
});
