import { describe, expect, it } from 'vitest';
import { MEASURE_GRID_METRES, MeasureGrid } from '../src/terrain/measure-grid';
import { GroundTextures } from '../src/terrain/terrain-textures';

const SIZE = 512, METRE = SIZE / MEASURE_GRID_METRES;
const { albedo, normal } = GroundTextures.create('grid', SIZE);
/** Brightness at a place, in metres. */
const at = (x: number, z: number): number => albedo[(Math.floor(z * METRE) * SIZE + Math.floor(x * METRE)) * 4];

describe('the ground that measures', () => {
  it('has a line at each metre, stronger at five and at ten', () => {
    const plain = at(3.5, 3.5);
    for (let m = 1; m < 10; m++) {
      expect(at(m, 3.5)).toBeGreaterThan(plain + 8);
      expect(at(3.5, m)).toBeGreaterThan(plain + 8);
    }
    expect(at(5, 3.5)).toBeGreaterThan(at(4, 3.5));
    expect(at(0, 3.5)).toBeGreaterThan(at(5, 3.5));
  });

  it('writes the metres in the cells along two sides only', () => {
    const written = (cx: number, cz: number): boolean => {
      for (let i = 1; i < 9; i++) for (let j = 1; j < 9; j++) if (at(cx + i / 10, cz + j / 10) > 150) return true;
      return false;
    };
    for (let m = 0; m < 10; m++) {
      expect(written(m, 0)).toBe(true);
      expect(written(0, m)).toBe(true);
      if (m) expect(written(m, 4)).toBe(false);
    }
  });

  it('is flat, and drawn small too', () => {
    expect([...normal.slice(0, 3)]).toEqual([128, 128, 255]);
    expect(MeasureGrid.texture(64).albedo.length).toBe(64 * 64 * 4);
  });
});
