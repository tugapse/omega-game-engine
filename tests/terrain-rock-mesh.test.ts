import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { icosphere, rockMesh, rockVariants } from '../src';

describe('rock-mesh', () => {
  it('subdivides an icosphere into 20 × 4^detail faces', () => {
    expect(icosphere(0).faces.length).toBe(20);
    expect(icosphere(1).faces.length).toBe(80);
    expect(icosphere(2).points.length).toBe(162);
  });

  it('makes a rock about 1 across and 1 tall, its bottom flat at 0', () => {
    const m = rockMesh({ seed: 3 });
    const ys = m.vertices.map((v) => v[1]);
    expect(Math.min(...ys)).toBeCloseTo(0, 6);
    expect(Math.max(...ys)).toBeCloseTo(1, 6);
    const across = Math.max(...m.vertices.map((v) => Math.hypot(v[0], v[2])));
    expect(across).toBeCloseTo(0.5, 6);
    expect(ys.filter((y) => y < 1e-6).length).toBeGreaterThan(3); // a flat bottom
    expect(m.indices.length).toBe(80 * 3);
  });

  it('points its normals outwards, and the same seed gives the same rock', () => {
    const m = rockMesh({ seed: 5, faceted: true });
    let out = 0;
    for (let i = 0; i < m.vertices.length; i++) {
      const v = m.vertices[i], n = m.normals[i];
      if ((v[0] * n[0] + (v[1] - 0.5) * n[1] + v[2] * n[2]) > 0) out++;
    }
    expect(out / m.vertices.length).toBeGreaterThan(0.9);
    expect(rockMesh({ seed: 5 }).vertices).toEqual(rockMesh({ seed: 5 }).vertices);
    expect(rockMesh({ seed: 6 }).vertices).not.toEqual(rockMesh({ seed: 5 }).vertices);
  });

  it('makes different variants', () => {
    const [a, b] = rockVariants(2);
    expect(a.vertices).not.toEqual(b.vertices);
  });
});
