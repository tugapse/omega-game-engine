import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { GROUND_KINDS, GroundTextures } from '../src';

const SIZE = 128;

describe('the generated grounds', () => {
  for (const kind of GROUND_KINDS) {
    const { albedo, normal } = GroundTextures.create(kind, SIZE, 1), at = (px: Uint8Array, x: number, y: number, c: number) => px[(y * SIZE + x) * 4 + c];

    it(`${kind} repeats: its sides differ as little as any two rows`, () => {
      const across = (a: number, b: number) => { let d = 0; for (let i = 0; i < SIZE; i++) d += Math.abs(at(albedo, a, i, 1) - at(albedo, b, i, 1)) + Math.abs(at(albedo, i, a, 1) - at(albedo, i, b, 1)); return d; };
      let usual = 0;
      for (let k = 0; k < SIZE - 1; k++) usual = Math.max(usual, across(k, k + 1));
      expect(across(SIZE - 1, 0)).toBeLessThanOrEqual(usual * 1.1);
    });

    it(`${kind} has heights and a relief that suits them`, () => {
      const heights = albedo.filter((_, i) => i % 4 === 3), out = normal.filter((_, i) => i % 4 === 2);
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(40);
      expect(Math.min(...out)).toBeGreaterThan(127);
    });
  }

  it('are the same every time', () => {
    expect(GroundTextures.create('gravel', 64, 3).albedo).toEqual(GroundTextures.create('gravel', 64, 3).albedo);
  });
});
