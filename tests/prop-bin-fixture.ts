/** Baked props for tests, written the way the editor writes them (its prop-bin-writer.ts, trimmed). */
import { PROP_BIN_MAGIC, PROP_BIN_VERSION, PropBinHeader } from '../src/props/prop-bin-reader';

const align4 = (n: number): number => Math.ceil(n / 4) * 4;

/** A box mesh of the props' vertex format: `size` across, `height` tall, standing on y = 0. */
export function boxMesh(size = 1, height = 1): { vertices: Float32Array; indices: Uint32Array } {
  const h = size / 2, corners = [[-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h], [-h, height, -h], [h, height, -h], [h, height, h], [-h, height, h]];
  const vertices = new Float32Array(corners.length * 12);
  corners.forEach((p, i) => vertices.set([...p, 0, 1, 0, i & 1, i >> 2, 0.5, p[1] / height, 0, 1], i * 12));
  const indices = new Uint32Array([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0]);
  return { vertices, indices };
}

/** What a test prop holds; anything left out gets a plain default. */
export interface FixtureInput {
  header?: Partial<Pick<PropBinHeader, 'category' | 'footprint' | 'collision' | 'wind' | 'shadows' | 'doubleSided' | 'alphaCutoff' | 'metres' | 'tint' | 'lod'>>;
  meshes?: { variant: number; lod: number; mesh: { vertices: Float32Array; indices: Uint32Array } }[];
  png?: Uint8Array;
  normal?: Uint8Array;
}

/**
 * The bytes of a baked prop.
 * @param input Its meshes and header values.
 */
export function propBinBytes(input: FixtureInput = {}): Uint8Array {
  const meshes = input.meshes ?? [{ variant: 0, lod: 0, mesh: boxMesh() }, { variant: 0, lod: 1, mesh: boxMesh() }];
  const totalVertices = meshes.reduce((s, m) => s + m.mesh.vertices.length, 0);
  const totalIndices = meshes.reduce((s, m) => s + m.mesh.indices.length, 0);
  let firstVertex = 0, firstIndex = 0;
  const list = meshes.map((m) => {
    const count = m.mesh.vertices.length / 12;
    const out = { variant: m.variant, lod: m.lod, firstVertex, vertexCount: count, firstIndex, indexCount: m.mesh.indices.length };
    firstVertex += count;
    firstIndex += m.mesh.indices.length;
    return out;
  });
  const header = (v: number, i: number, t: number): PropBinHeader => ({
    category: 'stone', footprint: { height: 1, radius: 0.5, trunk: 0, sink: 0 }, collision: { kind: 'none', radius: 0, minSize: 0 },
    wind: 'none', shadows: true, doubleSided: false, alphaCutoff: 0, lod: [30],
    ...input.header,
    variants: new Set(meshes.map((m) => m.variant)).size, levels: new Set(meshes.map((m) => m.lod)).size, vertexFloats: 12,
    vertices: { offset: v, count: totalVertices }, indices: { offset: i, count: totalIndices, type: 'u16' },
    textures: {
      ...(input.png && { albedo: { offset: t, length: input.png.length, mime: 'image/png', width: 1, height: 1 } }),
      ...(input.normal && { normal: { offset: t + align4(input.png?.length ?? 0), length: input.normal.length, mime: 'image/png', width: 1, height: 1 } }),
    },
    meshes: list,
  });
  // Offsets padded to a fixed width, so the header's length does not move them.
  const pad = 100000;
  const length = align4(new TextEncoder().encode(JSON.stringify(header(pad, pad, pad))).length);
  const v = 12 + length, i = v + totalVertices * 4, t = align4(i + totalIndices * 2), n = t + align4(input.png?.length ?? 0), end = align4(n + (input.normal?.length ?? 0));
  const json = new TextEncoder().encode(JSON.stringify(header(v, i, t)));
  const out = new Uint8Array(end);
  for (let k = 0; k < 4; k++) out[k] = PROP_BIN_MAGIC.charCodeAt(k);
  const view = new DataView(out.buffer);
  view.setUint32(4, PROP_BIN_VERSION, true);
  view.setUint32(8, length, true);
  out.fill(0x20, 12, 12 + length);
  out.set(json, 12);
  const vertices = new Float32Array(out.buffer, v, totalVertices), indices = new Uint16Array(out.buffer, i, totalIndices);
  let a = 0, b = 0;
  for (const m of meshes) {
    vertices.set(m.mesh.vertices, a);
    indices.set(m.mesh.indices, b);
    a += m.mesh.vertices.length;
    b += m.mesh.indices.length;
  }
  if (input.png) out.set(input.png, t);
  if (input.normal) out.set(input.normal, n);
  return out;
}
