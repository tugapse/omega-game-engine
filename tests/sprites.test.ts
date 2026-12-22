/** 2D: sorting layers, sprite sheets, clips and tile grids (pure, no GPU). */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { SortingLayers, SpriteClipPlayer, SpriteSheet, TileGrid, SpriteMesh } from '../src';

afterEach(() => SortingLayers.set([]));

describe('SortingLayers', () => {
  it('orders by layer, then by order in layer', () => {
    SortingLayers.set(['Background', 'Default', 'Foreground']);
    const back = SortingLayers.drawOrder('Background', 100);
    const def = SortingLayers.drawOrder('Default', -5);
    const front = SortingLayers.drawOrder('Foreground', -100);
    expect(back).toBeLessThan(def);
    expect(def).toBeLessThan(front);
    expect(SortingLayers.drawOrder('Default', 1)).toBeGreaterThan(def);
  });

  it('always has Default, and treats unknown layers as it', () => {
    SortingLayers.set(['Sky', 'Sky', ' ']);
    expect(SortingLayers.names).toEqual(['Default', 'Sky']);
    expect(SortingLayers.indexOf('Nope')).toBe(0);
  });
});

describe('SpriteSheet', () => {
  it('finds a frame of the grid, left to right and top to bottom', () => {
    const uv = SpriteSheet.frameUv(4, 2, 5);
    expect(uv.scale).toEqual([0.25, 0.5]);
    expect(uv.offset).toEqual([0.25, 0.5]);
  });

  it('wraps frame numbers and mirrors flipped frames in place', () => {
    expect(SpriteSheet.frameUv(2, 1, 3).offset).toEqual([0.5, 0]);
    const flipped = SpriteSheet.frameUv(2, 1, 0, true);
    expect(flipped.scale[0]).toBe(-0.5);
    expect(flipped.offset[0]).toBe(0.5);
  });

  it('keeps an inset frame off the edges of its neighbours, flipped or not', () => {
    const inset = SpriteSheet.frameUv(16, 1, 2, false, false, 0.01);
    const [u0, u1] = [inset.offset[0], inset.offset[0] + inset.scale[0]];
    expect(u0).toBeGreaterThan(2 / 16);
    expect(u1).toBeLessThan(3 / 16);
    const flipped = SpriteSheet.frameUv(16, 1, 2, true, false, 0.01);
    expect(flipped.offset[0]).toBeCloseTo(u1, 10);
    expect(flipped.offset[0] + flipped.scale[0]).toBeCloseTo(u0, 10);
  });

  it('sizes frames from the image', () => {
    expect(SpriteSheet.frameSize(256, 64, 4, 1)).toEqual([64, 64]);
    expect(SpriteSheet.frameCount(0, 3)).toBe(3);
  });
});

describe('SpriteMesh', () => {
  it('puts the pivot at the origin', () => {
    const mesh = new SpriteMesh(2, 1, [0.5, 0]);
    const xs = mesh.vertices.map((v) => v[0]), ys = mesh.vertices.map((v) => v[1]);
    expect(Math.min(...xs)).toBe(-1);
    expect(Math.max(...xs)).toBe(1);
    expect(Math.min(...ys)).toBeCloseTo(0);
    expect(Math.max(...ys)).toBe(1);
  });
});

describe('SpriteClipPlayer', () => {
  const walk = { name: 'walk', frames: [4, 5, 6], fps: 10, loop: true };

  it('steps through the frames at its speed and loops', () => {
    const p = new SpriteClipPlayer();
    p.start(walk);
    expect(p.advance(0)).toBe(true);
    expect(p.frame).toBe(4);
    expect(p.advance(0.05)).toBe(false);
    p.advance(0.06);
    expect(p.frame).toBe(5);
    p.advance(0.2);
    expect(p.frame).toBe(4);
  });

  it('stays on the last frame of a clip that does not loop', () => {
    const p = new SpriteClipPlayer();
    p.start({ ...walk, loop: false });
    p.advance(5);
    expect(p.frame).toBe(6);
    expect(p.finished).toBe(true);
  });

  it('reads saved clips with sane numbers', () => {
    expect(SpriteClipPlayer.readClip({ name: 'x', frames: ['2', -1], fps: 0 })).toEqual({ name: 'x', frames: [2, 0], fps: 10, loop: true });
  });
});

describe('TileGrid', () => {
  it('samples each tile inside its own frame of the tile set', () => {
    const g = new TileGrid(2, 1, [0, 9]);
    const uvs = g.mesh(1, 8, 2).uvs as unknown as number[][];
    const us = uvs.slice(4).map((uv) => uv[0]), vs = uvs.slice(4).map((uv) => uv[1]);
    // Tile 9 is the second of the bottom row: u in (1/8, 2/8), v in (1/2, 1).
    for (const u of us) { expect(u).toBeGreaterThan(1 / 8); expect(u).toBeLessThan(2 / 8); }
    for (const v of vs) { expect(v).toBeGreaterThan(0.5); expect(v).toBeLessThan(1); }
  });

  it('sets, gets and resizes keeping the bottom left', () => {
    const g = new TileGrid(3, 2);
    expect(g.set(2, 1, 7)).toBe(true);
    expect(g.set(2, 1, 7)).toBe(false);
    expect(g.set(5, 5, 1)).toBe(false);
    g.resize(4, 4);
    expect(g.get(2, 1)).toBe(7);
    expect(g.tiles.length).toBe(16);
  });

  it('builds one quad per tile', () => {
    const g = new TileGrid(2, 2);
    g.set(0, 0, 0);
    g.set(1, 1, 3);
    const mesh = g.mesh(0.5, 2, 2);
    expect(mesh.vertices.length).toBe(8);
    expect(mesh.indices.length).toBe(12);
    expect(Math.max(...mesh.vertices.map((v) => v[0]))).toBe(1);
  });

  it('covers filled cells with few rectangles', () => {
    const g = new TileGrid(4, 3);
    for (let x = 0; x < 4; x++) g.set(x, 0, 1); // floor
    g.set(1, 1, 1); g.set(2, 1, 1);             // a step
    g.set(1, 2, 1); g.set(2, 2, 1);
    const rects = g.solidRects();
    expect(rects).toEqual([
      { x: 0, y: 0, width: 4, height: 1 },
      { x: 1, y: 1, width: 2, height: 2 },
    ]);
  });
});
