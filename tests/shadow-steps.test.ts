/** The sun's shadow map follows the camera in steps, and always covers it. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { vec3 } from 'gl-matrix';
import { ShadowMatrices } from '../src';

describe('ShadowMatrices.directional', () => {
  const dir: vec3 = [0.3, -0.8, 0.45], distance = 60, tile = 2048;
  const at = (x: number, y = 20, z = 1234.5) => ShadowMatrices.directional(dir, [x, y, z], distance, tile);

  it('is the same matrix, bit for bit, for most steps of a walking camera', () => {
    let changes = 0, last = at(500);
    for (let i = 1; i <= 200; i++) {
      const m = at(500 + i * 0.1);
      if (!m.every((v, k) => v === last[k])) changes++;
      last = m;
    }
    // 20 m, in steps of 3.75 m across the light in each of three directions.
    expect(changes).toBeGreaterThan(3);
    expect(changes).toBeLessThan(20);
  });

  it('keeps the camera at its middle, within a step', () => {
    for (let x = -3000; x < 3000; x += 317.7) {
      const c = vec3.transformMat4(vec3.create(), [x, 20, 1234.5], at(x));
      expect(Math.abs(c[0])).toBeLessThan(0.04);
      expect(Math.abs(c[1])).toBeLessThan(0.04);
      expect(Math.abs(c[2])).toBeLessThan(0.5);
    }
  });

  it('moves by whole texels', () => {
    const a = at(0), b = at(400);
    for (const k of [12, 13]) {
      const texels = ((b[k] - a[k]) * tile) / 2;
      expect(Math.abs(texels - Math.round(texels))).toBeLessThan(0.01);
    }
  });

  it('covers everything the shader still shadows (sunShadowFade, light.frag), on any step', () => {
    const END = 0.95; // where the fade ends, as a share of the way to the map's edges
    for (let x = -3000; x < 3000; x += 317.7) {
      const c = vec3.transformMat4(vec3.create(), [x, 20, 1234.5], at(x));
      for (const k of [0, 1]) expect(Math.abs(c[k]) + END).toBeLessThan(1);
      expect(c[2] + (END * 4) / 3).toBeLessThan(1);
      expect(c[2] - (END * 2) / 3).toBeGreaterThan(-1);
    }
  });
});
