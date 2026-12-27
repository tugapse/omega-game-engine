/** What an editor needs of the strokes: to hear of them, to give one up, and to keep them when a terrain is made anew. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { TerrainBehaviour } from '../src';

const terrain = () => {
  const t = new TerrainBehaviour({} as WebGL2RenderingContext, { resolution: 16, size: 16, heightRange: [-50, 50], splatResolution: 16 });
  t.grid.add(0, 0);
  t.grid.add(1, 0);
  return t;
};
const flatten = (t: TerrainBehaviour, height: number) => {
  for (const c of t.grid.all()) { t.history.save(c); c.heights.fill(height); }
};
const stroke = (t: TerrainBehaviour, height: number) => { t.beginStroke('heights'); flatten(t, height); t.endStroke(); };

describe('strokes for an editor', () => {
  it('tells of each stroke that changed something, once it can be undone', () => {
    const t = terrain(), heard: boolean[] = [];
    t.history.onRecorded = () => heard.push(t.history.canUndo && !t.history.isOpen);
    t.beginStroke('heights');
    t.endStroke();
    expect(heard).toEqual([]);
    stroke(t, 3);
    expect(heard).toEqual([true]);
  });

  it('gives up a stroke, with nothing left to undo or redo', () => {
    const t = terrain(), relief = { seed: 1 } as unknown as TerrainBehaviour['relief'];
    t.relief = relief;
    t.beginStroke('heights');
    t.keepRelief();
    flatten(t, 7);
    t.relief = null;
    t.cancelStroke();
    expect(t.grid.heightAt(3, 3)).toBe(0);
    expect(t.relief).toBe(relief);
    expect([t.history.canUndo, t.history.canRedo, t.history.isOpen]).toEqual([false, false, false]);
  });

  it('a chunk put back has the ground it had', () => {
    const t = terrain(), chunk = t.grid.get(1, 0)!;
    stroke(t, 4);
    t.removeChunk(1, 0);
    expect(t.grid.heightAt(20, 3)).toBeUndefined();
    t.grid.put(chunk);
    expect(t.grid.heightAt(20, 3)).toBe(4);
    t.undo();
    expect(t.grid.heightAt(20, 3)).toBe(0);
  });

  it('a terrain made anew undoes the strokes, caves and relief of the one it was', () => {
    const was = terrain(), relief = { seed: 2 } as unknown as TerrainBehaviour['relief'];
    stroke(was, 5);
    was.addCave({ nodes: [{ x: 8, y: 0, z: 8, r: 2 }], edges: [] });
    was.beginStroke('heights');
    was.keepRelief();
    flatten(was, 9);
    was.relief = relief;
    was.endStroke();
    const now = terrain();
    now.fromJson(was.toJsonObject());
    now.takeOver(was);
    expect(now.grid.heightAt(3, 3)).toBe(9);
    now.undo();
    expect([now.grid.heightAt(3, 3), now.relief]).toEqual([5, null]);
    now.undo();
    expect(now.caves).toEqual([]);
    now.undo();
    expect(now.grid.heightAt(3, 3)).toBe(0);
    for (let i = 0; i < 3; i++) now.redo();
    expect([now.grid.heightAt(3, 3), now.caves.length, now.relief]).toEqual([9, 1, relief]);
  });
});
