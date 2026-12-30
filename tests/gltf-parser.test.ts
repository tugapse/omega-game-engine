import { describe, it, expect, vi } from 'vitest';
import { mat4, vec2, vec3 } from 'gl-matrix';

vi.hoisted(() => {
  (globalThis as unknown as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import {
  CameraOrbitBehaviour,
  GltfParser,
  GltfReader,
  LitMaterial,
  MeshData,
  SceneEntity,
  SkinnedMeshData,
} from '../src';

/** Builds a valid GLB v2 ArrayBuffer from a glTF JSON object and optional binary chunk. */
function makeGlb(doc: Record<string, unknown>, bin?: Uint8Array): ArrayBuffer {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(doc));
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const jsonChunkLen = jsonBytes.length + jsonPad;

  const binBytes = bin ?? new Uint8Array(0);
  const binPad = bin ? (4 - (binBytes.length % 4)) % 4 : 0;
  const binChunkLen = bin ? binBytes.length + binPad : 0;

  const totalLen = 12 + 8 + jsonChunkLen + (bin ? 8 + binChunkLen : 0);
  const out = new ArrayBuffer(totalLen);
  const dv = new DataView(out);
  const u8 = new Uint8Array(out);

  // Header
  dv.setUint32(0, 0x46546c67, true); // "glTF"
  dv.setUint32(4, 2, true);
  dv.setUint32(8, totalLen, true);

  // JSON chunk
  dv.setUint32(12, jsonChunkLen, true);
  dv.setUint32(16, 0x4e4f534a, true); // "JSON"
  u8.set(jsonBytes, 20);
  for (let i = 0; i < jsonPad; i++) u8[20 + jsonBytes.length + i] = 0x20;

  // BIN chunk
  if (bin) {
    const off = 20 + jsonChunkLen;
    dv.setUint32(off, binChunkLen, true);
    dv.setUint32(off + 4, 0x004e4942, true); // "BIN\0"
    u8.set(binBytes, off + 8);
  }
  return out;
}

function concatBins(parts: Uint8Array[]): { bin: Uint8Array; offsets: number[] } {
  const offsets: number[] = [];
  let total = 0;
  for (const p of parts) {
    const aligned = (total + 3) & ~3;
    offsets.push(aligned);
    total = aligned + p.byteLength;
  }
  const bin = new Uint8Array((total + 3) & ~3);
  parts.forEach((p, i) => bin.set(p, offsets[i]));
  return { bin, offsets };
}

describe('GltfParser', () => {
  it('detects GLB and glTF 2.0 buffers and rejects other formats', () => {
    const glb = makeGlb({ asset: { version: '2.0' } });
    const gltf = new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' } })).buffer;
    const obj = new TextEncoder().encode('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n').buffer;

    expect(GltfReader.isGlb(glb)).toBe(true);
    expect(GltfReader.isGltf(glb)).toBe(false);
    expect(GltfParser.isGltfOrGlb(glb)).toBe(true);

    expect(GltfReader.isGlb(gltf)).toBe(false);
    expect(GltfReader.isGltf(gltf)).toBe(true);
    expect(GltfParser.isGltfOrGlb(gltf)).toBe(true);

    expect(GltfParser.isGltfOrGlb(obj)).toBe(false);
  });

  it('parses a GLB with geometry, UVs (unflipped), PBR packed metallicRoughness, images, multi-primitive, skins and animations', () => {
    const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    const uvs = new Float32Array([0, 0, 1, 0, 0, 1]);
    const idx = new Uint16Array([0, 1, 2]);
    const joints = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const weights = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
    const ibm = new Float32Array(mat4.create());
    const times = new Float32Array([0, 1]);
    const transKeys = new Float32Array([0, 0, 0, 0, 2, 0]);
    const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

    const { bin, offsets } = concatBins([
      new Uint8Array(pos.buffer),
      new Uint8Array(uvs.buffer),
      new Uint8Array(idx.buffer),
      joints,
      new Uint8Array(weights.buffer),
      new Uint8Array(ibm.buffer),
      new Uint8Array(times.buffer),
      new Uint8Array(transKeys.buffer),
      fakePng,
    ]);

    const doc = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      buffers: [{ byteLength: bin.byteLength }],
      bufferViews: [
        { buffer: 0, byteOffset: offsets[0], byteLength: pos.byteLength },
        { buffer: 0, byteOffset: offsets[1], byteLength: uvs.byteLength },
        { buffer: 0, byteOffset: offsets[2], byteLength: idx.byteLength },
        { buffer: 0, byteOffset: offsets[3], byteLength: joints.byteLength },
        { buffer: 0, byteOffset: offsets[4], byteLength: weights.byteLength },
        { buffer: 0, byteOffset: offsets[5], byteLength: ibm.byteLength },
        { buffer: 0, byteOffset: offsets[6], byteLength: times.byteLength },
        { buffer: 0, byteOffset: offsets[7], byteLength: transKeys.byteLength },
        { buffer: 0, byteOffset: offsets[8], byteLength: fakePng.byteLength },
      ],
      accessors: [
        { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
        { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' },
        { bufferView: 2, componentType: 5123, count: 3, type: 'SCALAR' },
        { bufferView: 3, componentType: 5121, count: 3, type: 'VEC4' },
        { bufferView: 4, componentType: 5126, count: 3, type: 'VEC4' },
        { bufferView: 5, componentType: 5126, count: 1, type: 'MAT4' },
        { bufferView: 6, componentType: 5126, count: 2, type: 'SCALAR' },
        { bufferView: 7, componentType: 5126, count: 2, type: 'VEC3' },
      ],
      images: [
        { bufferView: 8, mimeType: 'image/png', name: 'albedo' },
        { bufferView: 8, mimeType: 'image/png', name: 'orm' },
      ],
      textures: [{ source: 0 }, { source: 1, sampler: 0 }],
      samplers: [{ wrapS: 33071 }],
      materials: [
        {
          name: 'Metal',
          pbrMetallicRoughness: {
            baseColorFactor: [0.8, 0.5, 0.2, 1],
            baseColorTexture: { index: 0 },
            metallicRoughnessTexture: { index: 1 },
            roughnessFactor: 0.4,
            metallicFactor: 0.9,
          },
          occlusionTexture: { index: 1 },
          alphaMode: 'MASK',
          alphaCutoff: 0.35,
          doubleSided: true,
        },
      ],
      meshes: [
        {
          name: 'TriMesh',
          primitives: [
            { attributes: { POSITION: 0, TEXCOORD_0: 1, JOINTS_0: 3, WEIGHTS_0: 4 }, indices: 2, material: 0 },
            { attributes: { POSITION: 0 }, indices: 2, material: 0 },
          ],
        },
      ],
      skins: [{ joints: [1], inverseBindMatrices: 5 }],
      nodes: [
        { name: 'Root', mesh: 0, skin: 0, children: [1], translation: [1, 2, 3] },
        { name: 'Bone0' },
      ],
      animations: [
        {
          name: 'Rise',
          samplers: [{ input: 6, output: 7, interpolation: 'LINEAR' }],
          channels: [{ sampler: 0, target: { node: 1, path: 'translation' } }],
        },
      ],
    };

    const model = GltfParser.parse(makeGlb(doc, bin));
    expect(model.unitScale).toBe(1);
    expect(model.images).toHaveLength(2);
    expect(model.images[0].data).toEqual(fakePng);
    // Without a wrap a texture repeats.
    expect(model.images.map((i) => i.wrap)).toEqual([[10497, 10497], [33071, 10497]]);

    expect(model.materials).toHaveLength(1);
    const mat = model.materials[0];
    expect(mat.name).toBe('Metal');
    expect(mat.color).toEqual([0.8, 0.5, 0.2, 1]);
    expect(mat.albedo).toBe(0);
    expect(mat.metallicRoughness).toBe(1);
    expect(mat.ao).toBe(1);
    expect(mat.roughness).toBeCloseTo(0.4);
    expect(mat.metallic).toBeCloseTo(0.9);
    expect(mat.alphaCutoff).toBeCloseTo(0.35);
    expect(mat.doubleSided).toBe(true);

    // Multi-primitive mesh: Root holds prim 0, child Root_prim_1 holds prim 1, Bone0 is child of Root.
    expect(model.meshes).toHaveLength(2);
    expect(model.meshes[0]).toBeInstanceOf(SkinnedMeshData);
    expect(model.meshes[0].uvs[2][1]).toBeCloseTo(1); // glTF top-left UV preserved without V flip
    expect(model.nodes).toHaveLength(3);
    expect(model.nodes[0].name).toBe('Root');
    expect(model.nodes[0].mesh).toBe(0);
    expect(model.nodes[1].name).toBe('Root_prim_1');
    expect(model.nodes[1].parent).toBe(0);
    expect(model.nodes[1].mesh).toBe(1);

    expect(model.skins).toHaveLength(1);
    expect(model.skins[0].joints).toEqual([2]); // Bone0 mapped index
    expect(model.clips).toHaveLength(1);
    expect(model.clips[0].name).toBe('Rise');
    expect(model.clips[0].duration).toBeCloseTo(1);
    expect(model.clips[0].channels[0].target).toBe('Bone0');
  });

  it('defaults metallic to 0 when metallicFactor and metallicRoughnessTexture are omitted', () => {
    const doc = {
      asset: { version: '2.0' },
      materials: [{ name: 'Matte', pbrMetallicRoughness: { roughnessFactor: 0.9 } }],
    };
    const model = GltfParser.parse(makeGlb(doc));
    expect(model.materials[0].roughness).toBeCloseTo(0.9);
    expect(model.materials[0].metallic).toBe(0);
  });

  it('reads the own light of a material, times its strength', () => {
    const emissiveFactor = [1, 0.5, 0.2];
    const model = GltfParser.parse(makeGlb({
      asset: { version: '2.0' },
      materials: [{ name: 'Lamp', emissiveFactor, extensions: { KHR_materials_emissive_strength: { emissiveStrength: 4 } } }, { name: 'Dim', emissiveFactor }, { name: 'Dark', emissiveFactor: [0, 0, 0] }],
    }));
    expect(model.materials.map((m) => m.emissiveFactor)).toEqual([[4, 2, 0.8], [1, 0.5, 0.2], undefined]);
  });

  it('parses .gltf JSON with data URI buffer and sets flatShading when requested', () => {
    const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    const b64 = Buffer.from(pos.buffer).toString('base64');
    const gltfJson = JSON.stringify({
      asset: { version: '2.0' },
      buffers: [{ uri: `data:application/octet-stream;base64,${b64}`, byteLength: pos.byteLength }],
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pos.byteLength }],
      accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      nodes: [{ name: 'FlatTri', mesh: 0 }],
    });
    const model = GltfParser.parse(new TextEncoder().encode(gltfJson).buffer, { flatShading: true });
    expect(model.meshes).toHaveLength(1);
    expect(model.meshes[0].providedNormals).toBe(false);
    expect(model.meshes[0].flatShading).toBe(true);
    expect(model.meshes[0].indices).toEqual([0, 1, 2]);
  });
});

describe('MeshData.calculateNormals (smooth vs flat)', () => {
  function makeCornerMesh(): MeshData {
    // Two perpendicular triangles sharing edge (0,0,0)-(0,1,0)
    const vertices = [
      vec3.fromValues(0, 0, 0),
      vec3.fromValues(1, 0, 0),
      vec3.fromValues(0, 1, 0),
      vec3.fromValues(0, 0, 1),
    ];
    const uvs = [
      vec2.fromValues(0, 0),
      vec2.fromValues(1, 0),
      vec2.fromValues(0, 1),
      vec2.fromValues(1, 1),
    ];
    // Tri 0: (0,1,2) -> normal (0,0,1); Tri 1: (0,2,3) -> normal (1,0,0)
    const indices = [0, 1, 2, 0, 2, 3];
    return new MeshData(vertices, [], uvs, indices);
  }

  it('defaults to smooth shading (averages shared vertex normals)', () => {
    const mesh = makeCornerMesh();
    mesh.calculateNormals();
    expect(mesh.vertices).toHaveLength(4);
    // Shared vertex 0 averages (0,0,1) and (1,0,0) -> (~0.707, 0, ~0.707)
    expect(mesh.normals[0][0]).toBeCloseTo(Math.SQRT1_2, 4);
    expect(mesh.normals[0][2]).toBeCloseTo(Math.SQRT1_2, 4);
  });

  it('expands shared vertices for crisp per-face normals when flat=true', () => {
    const mesh = makeCornerMesh();
    mesh.calculateNormals(true);
    expect(mesh.vertices).toHaveLength(6);
    expect(mesh.normals).toHaveLength(6);
    expect(mesh.uvs).toHaveLength(6);
    expect(mesh.indices).toEqual([0, 1, 2, 3, 4, 5]);
    // First face: pure +Z
    expect(mesh.normals[0][2]).toBeCloseTo(1, 5);
    expect(mesh.normals[0][0]).toBeCloseTo(0, 5);
    // Second face: pure +X
    expect(mesh.normals[3][0]).toBeCloseTo(1, 5);
    expect(mesh.normals[3][2]).toBeCloseTo(0, 5);
  });
});

describe('LitMaterial packed metallicRoughnessTex', () => {
  it('registers metallicRoughnessTex as an extra map slot', () => {
    expect(LitMaterial.extraMapKeys()).toContain('metallicRoughnessTex');
  });
});

describe('CameraOrbitBehaviour', () => {
  it('frames bounding boxes and positions the camera looking at the target', () => {
    const entity = SceneEntity.instanciate('OrbitCam');
    const orbit = new CameraOrbitBehaviour();
    entity.addBehaviour(orbit);
    orbit.initialize();
    orbit.frameBounds(vec3.fromValues(-1, 0, -1), vec3.fromValues(1, 2, 1), 45, 1.5);

    expect(orbit.target[0]).toBeCloseTo(0);
    expect(orbit.target[1]).toBeCloseTo(1);
    expect(orbit.target[2]).toBeCloseTo(0);
    expect(orbit.distance).toBeGreaterThan(2);

    const pos = entity.transform.position;
    const dist = vec3.distance(pos, orbit.target);
    expect(dist).toBeCloseTo(orbit.distance, 4);
  });
});

describe('vertex colours and the second uv', () => {
  it('are read from COLOR_0 and TEXCOORD_1, and kept when the faces are made flat', () => {
    const floats = new Float32Array([
      0, 0, 0, 1, 0, 0, 0, 1, 0, // POSITION
      1, 0, 0, 0, 1, 0, 0, 0, 1, // COLOR_0, vec3
      0, 0, 0.5, 0, 0, 0.5, // TEXCOORD_1
    ]);
    const glb = makeGlb({
      asset: { version: '2.0' },
      buffers: [{ byteLength: floats.byteLength }],
      bufferViews: [{ buffer: 0, byteLength: floats.byteLength }],
      accessors: [
        { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
        { bufferView: 0, byteOffset: 36, componentType: 5126, count: 3, type: 'VEC3' },
        { bufferView: 0, byteOffset: 72, componentType: 5126, count: 3, type: 'VEC2' },
      ],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 1, TEXCOORD_1: 2 } }] }],
      nodes: [{ mesh: 0 }],
    }, new Uint8Array(floats.buffer));
    const mesh = GltfParser.parse(glb).meshes[0]!;
    expect(mesh.colors!.map((c) => [...c])).toEqual([[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1]]);
    expect([...mesh.uvs2![1]!]).toEqual([0.5, 0]);
    mesh.indices = [0, 1, 2, 2, 1, 0];
    mesh.calculateNormals(true);
    expect(mesh.colors).toHaveLength(6);
    expect([...mesh.colors![3]!]).toEqual([0, 0, 1, 1]);
    const copy = new MeshData([]);
    copy.fromJson(JSON.parse(JSON.stringify(mesh.toJsonObject())));
    expect(copy.uvs2).toHaveLength(6);
  });
});
