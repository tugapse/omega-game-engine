import { describe, expect, it } from 'vitest';
import { AlphaCoverage } from '../src/textures/alpha-coverage';

/** Green lines a texel wide, every fourth column, on clear black: needles. */
const needles = (size: number): Uint8Array => {
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x += 4) rgba.set([40, 200, 60, 255], (y * size + x) * 4);
  return rgba;
};

describe('mipmaps of cut-out textures', () => {
  it('draw at least as much as the picture, down to the last', () => {
    const levels = AlphaCoverage.levels(needles(64), 64, 64, 0.5);
    expect(levels.map((l) => l.width)).toEqual([64, 32, 16, 8, 4, 2, 1]);
    for (const l of levels) expect(AlphaCoverage.of(l.rgba, 0.5)).toBeGreaterThanOrEqual(0.25);
  });

  it('keep the colour of what is drawn, also in the clear texels beside it', () => {
    for (const { rgba } of AlphaCoverage.levels(needles(32), 32, 32, 0.5)) {
      for (let i = 0; i < rgba.length; i += 4) expect([...rgba.slice(i, i + 3)]).toEqual([40, 200, 60]);
    }
  });

  it('leave a picture without holes as it averages, and one that is empty empty', () => {
    const solid = new Uint8Array(8 * 4 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i >> 2) % 2 ? 100 : 200));
    const levels = AlphaCoverage.levels(solid, 8, 4, 0.5);
    expect(levels.map((l) => [l.width, l.height])).toEqual([[8, 4], [4, 2], [2, 1], [1, 1]]);
    expect([...levels[1].rgba.slice(0, 4)]).toEqual([150, 150, 150, 255]);
    const empty = AlphaCoverage.levels(new Uint8Array(64), 4, 4, 0.5);
    expect(empty.every((l) => l.rgba.every((v) => v === 0))).toBe(true);
  });
});
