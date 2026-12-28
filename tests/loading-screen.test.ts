/** Loading screens: a scene shown while another gets ready behind it, and how far that is. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  Camera, EntityBehaviour, Font, LoadingProgressBehaviour, LoadingWork, ProgramQueue, Scene, SceneEntity, SceneHost, SceneReadiness, Scenes, UiProgress, UiText,
} from '../src';
import { TextPreparation } from '../src/text/text-preparation';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A scene that counts its draws instead of drawing. */
function fakeScene(name: string, ...behaviours: EntityBehaviour[]) {
  const scene = new Scene(), camera = new Camera(), entity = new SceneEntity('Things');
  scene.name = name;
  scene.addEntity(camera);
  scene.addEntity(entity);
  for (const b of behaviours) entity.addBehaviour(b);
  Object.defineProperty(scene, 'glContext', { value: { drawingBufferWidth: 200, drawingBufferHeight: 100 } });
  const seenBy: Camera[] = [];
  scene.draw = () => { seenBy.push(Camera.mainCamera); };
  return { scene, camera, seenBy };
}

/** A host that builds fake scenes and says what happens. */
function fakeHost(over: Partial<SceneHost> & { broken?: string[] } = {}) {
  const log: string[] = [];
  const host: SceneHost = {
    names: ['Menu', 'Level', 'Loading'], loadingScreen: 'Loading',
    prepare: async (name, options) => {
      log.push(`prepare ${name}${options?.behindScreen ? ' behind' : ''}`);
      if (over.broken?.includes(name)) throw new Error(`${name} is broken`);
      return fakeScene(name).scene;
    },
    activate: (name) => { log.push(`show ${name}`); },
    failed: (name) => { log.push(`failed ${name}`); },
    ...over,
  };
  Scenes.setHost(host, 'Menu');
  return log;
}

beforeEach(() => Scenes.setHost(null));

describe('Scenes.load with a loading screen', () => {
  it('shows it, prepares the scene behind it and changes when it is ready', async () => {
    const log = fakeHost();
    const start = performance.now(), loading = Scenes.load('Level');
    expect([Scenes.loading, Scenes.progress, Scenes.current]).toEqual(['Level', 0, 'Menu']);
    expect(await loading).toBe(true);
    expect(log).toEqual(['prepare Loading', 'show Loading', 'prepare Level behind', 'show Level']);
    expect([Scenes.loading, Scenes.progress, Scenes.current]).toEqual([null, 1, 'Level']);
    expect(performance.now() - start).toBeGreaterThan(480);
    expect(ProgramQueue.spread).toBe(false);
  });

  it('goes without it when asked, for scenes that do, for itself and to start again', async () => {
    const log = fakeHost({ loadsPlainly: (name) => name === 'Level' });
    await Scenes.load('Menu');
    await Scenes.load('Level');
    await Scenes.load('Loading');
    expect(log).toEqual(['prepare Menu', 'show Menu', 'prepare Level', 'show Level', 'prepare Loading', 'show Loading']);
    log.length = 0;
    await Scenes.load('Level', { loadingScreen: false });
    expect(log).toEqual(['prepare Level', 'show Level']);
    await Scenes.load('Level', { loadingScreen: true });
    expect(log).toContain('show Loading');
    await expect(Scenes.load('Level', { loadingScreen: 'Nothing' })).rejects.toThrow("no scene called 'Nothing'");
  });

  it('stays up when another scene is asked for meanwhile', async () => {
    const log = fakeHost(), first = Scenes.load('Level');
    await vi.waitFor(() => expect(log).toContain('prepare Level behind'));
    const second = Scenes.load('Menu');
    expect([await first, await second]).toEqual([false, true]);
    expect(log).toEqual(['prepare Loading', 'show Loading', 'prepare Level behind', 'prepare Menu behind', 'show Menu']);
  });

  it('goes back to the scene before when the new one fails, and does without a broken loading screen', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let log = fakeHost({ broken: ['Level'] });
    await expect(Scenes.load('Level')).rejects.toThrow('Level is broken');
    expect(log.slice(2)).toEqual(['prepare Level behind', 'failed Level', 'prepare Menu behind', 'show Menu']);
    expect([Scenes.current, Scenes.loading, ProgramQueue.spread]).toEqual(['Menu', null, false]);
    log = fakeHost({ broken: ['Loading'] });
    expect(await Scenes.load('Level')).toBe(true);
    expect(log).toEqual(['prepare Loading', 'prepare Level', 'show Level']);
    vi.restoreAllMocks();
  });
});

describe('SceneReadiness', () => {
  it('waits for files, lets behaviours prepare, and draws with the scene\'s own camera', async () => {
    class Digger extends EntityBehaviour { left = 3; override prepareToShow() { return --this.left <= 0; } }
    const digger = new Digger(), { scene, camera, seenBy } = fakeScene('Level', digger), other = new Camera();
    Camera.setMainCamera(other);
    const parts: number[] = [], ready = new SceneReadiness({ limit: 5000, progress: (p) => parts.push(p) });
    let arrive = () => {};
    void LoadingWork.track(new Promise<void>((r) => (arrive = r)));
    const waiting = ready.wait(scene);
    await sleep(60);
    expect([seenBy.length, digger.left]).toEqual([0, 3]);
    arrive();
    expect(await waiting).toBe(true);
    expect(digger.left).toBeLessThanOrEqual(0);
    expect(seenBy.length).toBeGreaterThanOrEqual(2);
    expect(seenBy.every((c) => c === camera)).toBe(true);
    expect(Camera.mainCamera).toBe(other);
    expect(camera.aspectRatio).toBe(2);
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
  });

  it('draws again while something goes on, and gives up at its limit', async () => {
    const { scene, seenBy } = fakeScene('Level');
    const draw = scene.draw;
    let more = 4;
    scene.draw = () => { draw(); if (more-- > 0) LoadingWork.goesOn(); };
    expect(await new SceneReadiness({ limit: 5000 }).wait(scene)).toBe(true);
    expect(seenBy).toHaveLength(6);

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let arrive = () => {};
    void LoadingWork.track(new Promise<void>((r) => (arrive = r)));
    expect(await new SceneReadiness({ limit: 80 }).wait(scene)).toBe(false);
    expect(warn.mock.calls[0][0]).toMatch(/not ready after/);
    arrive();
    warn.mockRestore();
  });
});

describe('ProgramQueue', () => {
  it('links at once, or one a frame while a loading screen is up', async () => {
    const at: string[] = [], slow = (name: string) => () => { at.push(name); const t = performance.now(); while (performance.now() - t < 10); return name; };
    expect(await ProgramQueue.run(slow('a'))).toBe('a');
    ProgramQueue.begin();
    const all = Promise.all(['b', 'c', 'd'].map((n) => ProgramQueue.run(slow(n))));
    expect(at).toEqual(['a']);
    await vi.waitFor(() => expect(at.length).toBe(2), { interval: 1 });
    ProgramQueue.end();
    expect(at).toEqual(['a', 'b', 'c', 'd']);
    expect(await all).toEqual(['b', 'c', 'd']);
  });
});

describe('LoadingProgressBehaviour', () => {
  it('fills a bar and writes a text, and tries itself out when nothing loads', () => {
    const bar = new UiProgress(), text = new UiText(), loading = new LoadingProgressBehaviour();
    bar.max = 200;
    fakeScene('Loading', bar, text, loading);
    loading.text = 'Loading {percent}%';
    loading.show(0.456);
    expect([bar.value, text.text]).toEqual([91.2, 'Loading 45%']);
    loading.update(1);
    expect(bar.value).toBe(50);
    const copy = new LoadingProgressBehaviour();
    copy.fromJson(JSON.parse(JSON.stringify(loading.toJsonObject())));
    expect(copy.text).toBe('Loading {percent}%');
  });
});

describe('TextPreparation', () => {
  it('draws the characters of hidden texts too, accents whole, and says when some are left', () => {
    const drawn: string[] = [];
    let font = { ready: true, glyph: (c: string) => { drawn.push(c); return c === 'z' ? null : {}; } };
    const get = vi.spyOn(Font, 'get').mockImplementation(() => font as unknown as Font);
    const { scene } = fakeScene('Texts'), hidden = new SceneEntity('Hidden'), text = new UiText();
    hidden.show = false;
    text.text = 'ae\u0301\n';
    hidden.addBehaviour(text);
    scene.addEntity(hidden);
    expect(TextPreparation.step(scene.objects)).toBe(true);
    expect(drawn).toEqual(['a', 'e\u0301', ...'0123456789']);
    text.text = 'z';
    expect(TextPreparation.step(scene.objects)).toBe(false);
    font = { ...font, ready: false };
    expect(TextPreparation.step(scene.objects)).toBe(true);
    get.mockRestore();
  });
});
