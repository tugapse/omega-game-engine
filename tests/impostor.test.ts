/** The planes that stand in for a prop: each shows the photograph taken facing it. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { vec3 } from 'gl-matrix';
import { IMPOSTOR_SIDES, IMPOSTOR_VIEWS, ImpostorBaker, ImpostorPlanes, InstancedMeshRendererBehaviour, LitMaterial, PackedMeshData, PlantGroups, PropDraws, TerrainVegetationBehaviour } from '../src';

function mesh(points: number[][]): PackedMeshData {
  const v = new Float32Array(points.length * 12);
  points.forEach((p, i) => v.set(p, i * 12));
  return PackedMeshData.fromInterleaved(v, new Uint16Array(points.map((_, i) => i)));
}

describe('ImpostorPlanes', () => {
  const tree = mesh([[0, -0.1, 0], [2, 3, 0], [-1, 4, 1.5], [0, 6, -0.5], [0.5, 5, -2]]);
  const frame = ImpostorPlanes.frame(tree);

  it('frame everything the mesh holds, in every photograph', () => {
    expect([frame.radius, frame.bottom, frame.top].map((v) => +v.toFixed(3))).toEqual([+Math.hypot(0.5, 2).toFixed(3), -0.1, 6]);
    for (let view = 0; view < IMPOSTOR_VIEWS; view++) {
      const m = ImpostorPlanes.matrix(frame, view);
      for (let i = 0; i < tree.packedVertices.length; i += 12) {
        const p = vec3.transformMat4(vec3.create(), Array.from(tree.packedVertices.subarray(i, i + 3)) as vec3, m);
        for (const c of p) expect(Math.abs(c)).toBeLessThan(1);
      }
    }
  });

  it('show at each corner the part of the atlas photographed there', () => {
    const planes = ImpostorPlanes.mesh(frame, 1, 3), v = planes.packedVertices;
    expect(planes.packedIndices.length).toBe(IMPOSTOR_VIEWS * 6);
    for (let i = 0; i < IMPOSTOR_VIEWS * 4; i++) {
      const view = i >> 2, at = Array.from(v.subarray(i * 12, i * 12 + 3)) as vec3;
      const clip = vec3.transformMat4(vec3.create(), at, ImpostorPlanes.matrix(frame, view));
      expect(v[i * 12 + 6]).toBeCloseTo((view + (clip[0] + 1) / 2) / IMPOSTOR_VIEWS, 5);
      expect(v[i * 12 + 7]).toBeCloseTo((1 + (clip[1] + 1) / 2) / 3, 5);
      // The corner lies on a plane that faces the camera that took it.
      expect(v[i * 12 + 4]).toBe(view === IMPOSTOR_SIDES ? 1 : 0);
    }
  });
});

describe('ImpostorBaker', () => {
  const set = (lod: number[], triangles: number) => ({
    uri: 'p', header: { lod }, lods: [[PackedMeshData.fromInterleaved(new Float32Array(36), new Uint16Array(triangles * 3))]],
  }) as any;

  it('makes none for a prop with no far distance or already simple, without touching the GPU', () => {
    expect(ImpostorBaker.of({} as any, set([], 500))).toBeNull();
    expect(ImpostorBaker.of({} as any, set([40], 12))).toBeNull();
  });

  it('a failure leaves the prop with its meshes, and is not tried again', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const s = set([40], 500);
    expect([ImpostorBaker.of({} as any, s), ImpostorBaker.of({} as any, s)]).toEqual([null, null]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('where an impostor starts', () => {
  it('is after the finer levels, and not before its planes stop showing', () => {
    const cases: [number[], number][] = [[[30, 80], 30], [[12, 30], 30], [[20, 50], 30], [[8, 15], 15], [[80], 80], [[40, 100], 40], [[], 0]];
    for (const [lod, start] of cases) expect(ImpostorBaker.start(lod)).toBe(start);
  });

  it('leaves the level before it to be drawn', () => {
    const mesh = () => PackedMeshData.fromInterleaved(new Float32Array(3 * 12), new Uint16Array([0, 1, 2]));
    const set = {
      uri: 'p', header: { lod: [12, 30], levels: 3, shadows: true, wind: 'none' }, lods: [[mesh(), mesh(), mesh()]], material: new LitMaterial(),
      impostor: { start: 30, end: 34.5, meshes: [mesh()], material: new LitMaterial() },
    } as any;
    const g = PropDraws.group({} as any, 'k', set, 0, { wind: null, impostors: true, roundLight: false });
    expect([5, 20, 50].map((d) => PlantGroups.levels(g, d, d, [])[0])).toEqual([0, 1, 3]);
  });
});

describe('meshes beside an impostor', () => {
  it('are the finest, and one coarser for the shadows and what is dissolving', () => {
    const levels = [0, 1, 2].map(() => PackedMeshData.fromInterleaved(new Float32Array(3 * 12), new Uint16Array([0, 1, 2])));
    const planes = PackedMeshData.fromInterleaved(new Float32Array(3 * 12), new Uint16Array([0, 1, 2]));
    const set = {
      uri: 'p', header: { lod: [30, 80], levels: 3, shadows: true, wind: 'none' }, lods: [levels], material: new LitMaterial(),
      impostor: { start: 30, end: 34.5, meshes: [planes], material: new LitMaterial() },
    } as any;
    const g = PropDraws.group({} as any, 'k', set, 0, { wind: null, impostors: true, roundLight: false });
    expect(g.levels).toEqual([levels[0], levels[1], planes]);
    expect(PlantGroups.levels(g, 5, 10, [])).toEqual([0]);
    expect(PlantGroups.levels(g, 31, 40, [])).toEqual([1, 2]);
    expect(PlantGroups.levels(g, 50, 60, [])).toEqual([2]);
    expect(PlantGroups.shadowLevel(g, 5, 1)).toBe(1);
    expect(PlantGroups.shadowLevel(g, 40, 1)).toBe(2);
  });
});

describe('round light', () => {
  const tall = new Float32Array(3 * 12);
  [[0, 0, 0], [2, 4, 0], [-2, 4, 0]].forEach((p, i) => tall.set(p, i * 12));
  const level = () => PackedMeshData.fromInterleaved(tall, new Uint16Array([0, 1, 2]));
  const set = () => ({
    uri: 'p', header: { lod: [40], levels: 1, shadows: true, wind: 'none' }, lods: [[level()]], material: new LitMaterial(),
    impostor: { start: 40, end: 46, meshes: [level()], material: new LitMaterial() },
  }) as any;
  const ball = (roundLight: boolean) => {
    const g = PropDraws.group({} as any, 'k', set(), 0, { wind: null, impostors: true, roundLight });
    return g.levels.map((_, l) => { const r = new InstancedMeshRendererBehaviour({} as any); g.dress(r, l); return [r.impostor, r.roundLight]; });
  };

  it('is the same ball, around the crown, for the mesh and its impostor, and off unless asked for', () => {
    const around = { center: 4, radius: 2, height: 1e-3 };
    expect(ball(true)).toEqual([[false, around], [true, around]]);
    expect(ball(false)).toEqual([[false, null], [true, null]]);
  });

  it('is saved with the trees', () => {
    const a = new TerrainVegetationBehaviour({} as any), b = new TerrainVegetationBehaviour({} as any);
    expect(a.roundLight).toBe(false);
    a.roundLight = true;
    b.fromJson(JSON.parse(JSON.stringify(a.toJsonObject())));
    expect(b.roundLight).toBe(true);
  });
});
