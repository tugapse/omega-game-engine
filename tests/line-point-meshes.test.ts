/** Meshes made of lines or points: no surface, so no tangents, no triangle normals and no shadow. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  DependencyManager, GLPrimitiveType, Mesh, MeshData, MeshRendererBehaviour, Primitives, SceneEntity, Shader, ShadowCasters, UnlitMaterial, UnlitShader,
} from '../src';

const gl = new Proxy({}, { get: (_t, k: string) => (/^[A-Z_0-9]+$/.test(k) ? 0 : () => null) }) as unknown as WebGL2RenderingContext;
new DependencyManager().registerDependencies();

const { LINES, POINTS, TRIANGLES, LINE_STRIP, LINE_LOOP, TRIANGLE_STRIP } = GLPrimitiveType;
const square = (indices: number[], normals: number[][] = []) =>
  new MeshData([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]] as any, normals as any, [[0, 0], [1, 0], [1, 1], [0, 1]] as any, indices);
const upload = (mesh: MeshData, primitive?: GLPrimitiveType) => new Shader(gl, new UnlitMaterial() as any, '', '').initBuffers(gl, mesh, primitive);
const rounded = (vectors: ArrayLike<number>[] | undefined) => vectors?.map((v) => Array.from(v, (n) => Math.round(n) + 0));

describe('Uploading a mesh', () => {
  it.each([['lines', LINES, [0, 1, 1, 2, 2, 3, 3, 0]], ['points', POINTS, [0, 1, 2, 3]], ['a line loop', LINE_LOOP, [0, 1, 2, 3]]])(
    'takes %s with any number of indices, and works out no tangents', (_name, primitive, indices) => {
      const mesh = square(indices as number[]);
      upload(mesh, primitive as GLPrimitiveType);
      expect(mesh.tangents).toBeUndefined();
      expect(rounded(mesh.normals)).toEqual(Array(4).fill([0, 1, 0]));
    });

  it('keeps the normals lines bring', () => {
    const normals = Array(4).fill([0, 0, 1]), mesh = square([0, 1], normals);
    upload(mesh, LINES);
    expect(mesh.normals).toEqual(normals);
  });

  it('still works out the normals and tangents of triangles', () => {
    const mesh = square([0, 1, 2, 0, 2, 3]);
    upload(mesh);
    expect(rounded(mesh.normals)).toEqual(Array(4).fill([0, 0, 1]));
    expect(rounded(mesh.tangents)).toEqual(Array(4).fill([1, 0, 0]));
  });

  it('leaves out indices that do not complete a triangle', () => {
    const mesh = square([0, 1, 2, 0, 2, 3, 1]);
    expect(() => upload(mesh)).not.toThrow();
    expect(rounded(mesh.normals)).toEqual(Array(4).fill([0, 0, 1]));
  });
});

describe('A renderer of lines or points', () => {
  const renderer = (type: GLPrimitiveType, indices: number[]) => {
    const r = new MeshRendererBehaviour(gl);
    r.drawPrimitiveType = type;
    r.mesh = Object.assign(new Mesh(), { meshData: square(indices) });
    r.shader = new UnlitShader(gl, new UnlitMaterial());
    return r;
  };

  it('starts with its own mesh', () => {
    const r = renderer(LINES, [0, 1, 1, 2, 2, 3, 3, 0]);
    r.initialize();
    expect(r.mesh.meshData.tangents).toBeUndefined();
  });

  it('casts no shadow', () => {
    const entity = (type: GLPrimitiveType) => {
      const e = new SceneEntity('e'), r = renderer(type, [0, 1, 2]);
      r.initialize = () => true;
      e.addBehaviour(r);
      return e;
    };
    const solid = entity(TRIANGLES);
    expect(ShadowCasters.among([entity(LINES), solid, entity(POINTS)])).toEqual([solid]);
  });

  it('counts what it draws', () => {
    expect(renderer(LINES, [0, 1, 1, 2]).trianglesDrawn).toBe(2);
    expect(renderer(POINTS, [0, 1, 2]).trianglesDrawn).toBe(3);
    expect([LINE_STRIP, LINE_LOOP, TRIANGLE_STRIP, TRIANGLES].map((t) => Primitives.count(t, 6))).toEqual([5, 6, 4, 2]);
  });

  it('is saved as lines or points', () => {
    for (const type of [LINES, POINTS]) {
      const back = new MeshRendererBehaviour(gl);
      back.fromJson(JSON.parse(JSON.stringify(renderer(type, [0, 1]).toJsonObject())));
      expect(back.drawPrimitiveType).toBe(type);
    }
  });
});
