import { mat3, mat4, quat, vec3 } from 'gl-matrix';
import { AnimatedProperty, AnimationChannel, AnimationClip, AnimationInterpolation } from '../../animation/animation-clip';
import { MeshData } from '../../core/mesh';
import { ModelData, ModelImage, ModelMaterial, ModelNode, ModelSkin, SkinnedMeshData } from '../../core/model/model-data';
import { GltfAccessorReader } from './gltf-accessor';
import { GltfReader } from './gltf-reader';
import { GLTF_MODE_TRIANGLES, GltfDocument, GltfNode, GltfPrimitive } from './gltf-types';

/** Options controlling how a glTF / GLB model is parsed. */
export interface GltfParseOptions {
  /**
   * When true, meshes that do not provide vertex normals are flagged for flat shading
   * instead of smooth shading. Defaults to `false` (smooth shading).
   */
  flatShading?: boolean;
}

/** WebGL's REPEAT, what a glTF texture does when it does not tell. */
const REPEAT = 10497;

interface ParsedPrimitiveRef {
  meshIndex: number;
  materialIndex?: number;
}

/**
 * Parses glTF 2.0 files (`.glb` binary containers and `.gltf` JSON documents)
 * into {@link ModelData}: scene node hierarchy, static and skinned meshes,
 * PBR materials (including packed metallic-roughness textures), embedded or
 * external images, skins, and keyframe animations.
 */
export class GltfParser {
  /** Checks whether `buffer` is a GLB binary file (magic `glTF`, version 2). */
  static isGlb(buffer: ArrayBuffer): boolean {
    return GltfReader.isGlb(buffer);
  }

  /** Checks whether `buffer` is a UTF-8 glTF 2.0 JSON document. */
  static isGltf(buffer: ArrayBuffer): boolean {
    return GltfReader.isGltf(buffer);
  }

  /** Checks whether `buffer` is either `.glb` or `.gltf` (2.0). */
  static isGltfOrGlb(buffer: ArrayBuffer): boolean {
    return GltfReader.isGltfOrGlb(buffer);
  }

  /**
   * Parses a `.glb` or `.gltf` buffer into a {@link ModelData}.
   * @param buffer Raw file bytes.
   * @param options Optional parse settings (such as `flatShading`).
   */
  static parse(buffer: ArrayBuffer, options: GltfParseOptions = {}): ModelData {
    const { doc, bin } = GltfReader.read(buffer);
    return new GltfConverter(doc, bin, options).convert();
  }
}

class GltfConverter {
  private readonly buffers: (Uint8Array | undefined)[];
  private readonly reader: GltfAccessorReader;
  private readonly model: ModelData = {
    nodes: [],
    meshes: [],
    skins: [],
    clips: [],
    materials: [],
    images: [],
    unitScale: 1,
  };
  /** Maps glTF mesh index -> parsed engine mesh/material entries (one per triangle primitive). */
  private readonly meshPrimitives: ParsedPrimitiveRef[][] = [];
  /** Maps glTF node index -> ModelData.nodes index. */
  private readonly nodeMap = new Map<number, number>();

  constructor(
    private readonly doc: GltfDocument,
    private readonly bin: Uint8Array | undefined,
    private readonly options: GltfParseOptions,
  ) {
    this.buffers = this.resolveBuffers();
    this.reader = new GltfAccessorReader(doc, this.buffers);
  }

  convert(): ModelData {
    this.readImages();
    this.readMaterials();
    this.readMeshes();
    this.readNodes();
    this.readSkins();
    this.readAnimations();
    return this.model;
  }

  private resolveBuffers(): (Uint8Array | undefined)[] {
    const list = this.doc.buffers ?? [];
    return list.map((buf, index) => {
      if (!buf.uri) {
        return index === 0 ? this.bin : undefined;
      }
      const decoded = GltfReader.decodeDataUri(buf.uri);
      return decoded ? decoded.bytes : undefined;
    });
  }

  private readImages(): void {
    const images = this.doc.images ?? [];
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const name = img.name || `image_${i}`;
      if (img.bufferView !== undefined) {
        const viewBytes = this.reader.readBufferView(img.bufferView);
        const data = viewBytes ? new Uint8Array(viewBytes) : undefined;
        this.model.images.push({
          name,
          mimeType: img.mimeType || 'image/png',
          data,
        });
      } else if (img.uri) {
        const decoded = GltfReader.decodeDataUri(img.uri);
        if (decoded) {
          this.model.images.push({
            name,
            mimeType: img.mimeType || decoded.mimeType,
            data: decoded.bytes,
          });
        } else {
          this.model.images.push({
            name,
            mimeType: img.mimeType || GltfConverter.mimeFromPath(img.uri),
            path: img.uri,
          });
        }
      } else {
        this.model.images.push({ name, mimeType: img.mimeType || 'image/png' });
      }
    }
    for (const { source, sampler } of this.doc.textures ?? []) {
      const image = source === undefined ? undefined : this.model.images[source], how = sampler === undefined ? undefined : this.doc.samplers?.[sampler];
      if (image) image.wrap ??= [how?.wrapS ?? REPEAT, how?.wrapT ?? REPEAT];
    }
  }

  private imageIndexOfTexture(textureIndex: number | undefined): number | undefined {
    if (textureIndex === undefined) return undefined;
    const source = this.doc.textures?.[textureIndex]?.source;
    if (source === undefined || source < 0 || source >= this.model.images.length) return undefined;
    return source;
  }

  private readMaterials(): void {
    const materials = this.doc.materials ?? [];
    for (let i = 0; i < materials.length; i++) {
      const src = materials[i];
      const pbr = src.pbrMetallicRoughness;
      const baseColor = pbr?.baseColorFactor ?? [1, 1, 1, 1];
      const mat: ModelMaterial = {
        name: src.name || `Material_${i}`,
        color: [baseColor[0], baseColor[1], baseColor[2], baseColor[3]],
        albedo: this.imageIndexOfTexture(pbr?.baseColorTexture?.index),
        metallicRoughness: this.imageIndexOfTexture(pbr?.metallicRoughnessTexture?.index),
        normal: this.imageIndexOfTexture(src.normalTexture?.index),
        ao: this.imageIndexOfTexture(src.occlusionTexture?.index),
        emissive: this.imageIndexOfTexture(src.emissiveTexture?.index),
        roughness: pbr?.roughnessFactor ?? 1.0,
        metallic: pbr?.metallicFactor ?? (pbr?.metallicRoughnessTexture ? 1.0 : 0.0),
        doubleSided: !!src.doubleSided,
      };
      const glow = src.emissiveFactor, strength = src.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
      if (glow?.some((c) => c > 0)) mat.emissiveFactor = [glow[0] * strength, glow[1] * strength, glow[2] * strength];
      if (src.alphaMode === 'MASK') {
        mat.alphaCutoff = src.alphaCutoff ?? 0.5;
      }
      this.model.materials.push(mat);
    }
  }

  private readMeshes(): void {
    const meshes = this.doc.meshes ?? [];
    for (let m = 0; m < meshes.length; m++) {
      const refs: ParsedPrimitiveRef[] = [];
      for (const prim of meshes[m].primitives ?? []) {
        const mode = prim.mode ?? GLTF_MODE_TRIANGLES;
        if (mode !== GLTF_MODE_TRIANGLES) {
          console.warn(`GltfParser: skipping non-triangle primitive mode ${mode} in mesh ${m}.`);
          continue;
        }
        const meshData = this.parsePrimitive(prim);
        if (!meshData) continue;
        const meshIndex = this.model.meshes.length;
        this.model.meshes.push(meshData);
        refs.push({ meshIndex, materialIndex: prim.material });
      }
      this.meshPrimitives.push(refs);
    }
  }

  private parsePrimitive(prim: GltfPrimitive): MeshData | null {
    const posAccessor = prim.attributes['POSITION'];
    if (posAccessor === undefined) return null;

    const vertices = this.reader.readVec3(posAccessor);
    if (!vertices.length) return null;

    const normAccessor = prim.attributes['NORMAL'];
    const normals = normAccessor !== undefined ? this.reader.readVec3(normAccessor) : [];

    // glTF 2.0 uses top-left (0, 0) UV origin, matching omega-engine's Texture upload (UNPACK_FLIP_Y_WEBGL = false).
    const uvAccessor = prim.attributes['TEXCOORD_0'];
    const uvs = uvAccessor !== undefined ? this.reader.readVec2(uvAccessor) : [];

    let indices: number[];
    if (prim.indices !== undefined) {
      indices = this.reader.readIndices(prim.indices);
    } else {
      indices = new Array<number>(vertices.length);
      for (let i = 0; i < vertices.length; i++) indices[i] = i;
    }

    const jointsAccessor = prim.attributes['JOINTS_0'];
    const weightsAccessor = prim.attributes['WEIGHTS_0'];
    let mesh: MeshData;
    if (jointsAccessor !== undefined && weightsAccessor !== undefined) {
      const skinned = new SkinnedMeshData(vertices, normals, uvs, indices);
      skinned.joints = this.reader.readJoints(jointsAccessor);
      skinned.weights = this.reader.readFloat32(weightsAccessor);
      mesh = skinned;
    } else {
      mesh = new MeshData(vertices, normals, uvs, indices);
    }

    const uv2Accessor = prim.attributes['TEXCOORD_1'];
    if (uv2Accessor !== undefined) mesh.uvs2 = this.reader.readVec2(uv2Accessor);
    const colorAccessor = prim.attributes['COLOR_0'];
    if (colorAccessor !== undefined) mesh.colors = this.reader.readColors(colorAccessor);

    if (normals.length === vertices.length) {
      mesh.providedNormals = true;
    } else if (this.options.flatShading) {
      mesh.flatShading = true;
    }
    return mesh;
  }

  private readNodes(): void {
    const srcNodes = this.doc.nodes ?? [];
    if (!srcNodes.length) return;

    const parentOf = new Int32Array(srcNodes.length).fill(-1);
    for (let i = 0; i < srcNodes.length; i++) {
      for (const child of srcNodes[i].children ?? []) {
        if (child >= 0 && child < srcNodes.length) parentOf[child] = i;
      }
    }

    // Walk active scene roots first (or all orphan roots if no scenes array).
    const sceneIdx = this.doc.scene ?? 0;
    const roots = this.doc.scenes?.[sceneIdx]?.nodes ?? [];
    const ordered: number[] = [];
    const visited = new Set<number>();

    const visit = (idx: number) => {
      if (visited.has(idx) || idx < 0 || idx >= srcNodes.length) return;
      visited.add(idx);
      ordered.push(idx);
      for (const c of srcNodes[idx].children ?? []) visit(c);
    };

    if (roots.length) {
      for (const r of roots) visit(r);
    }
    for (let i = 0; i < srcNodes.length; i++) {
      if (!visited.has(i) && parentOf[i] === -1) visit(i);
    }
    for (let i = 0; i < srcNodes.length; i++) visit(i);

    for (const srcIdx of ordered) {
      const src = srcNodes[srcIdx];
      const { translation, rotation, scale } = GltfConverter.decomposeNodeTransform(src);
      const mappedParent = parentOf[srcIdx] >= 0 ? (this.nodeMap.get(parentOf[srcIdx]) ?? -1) : -1;
      const prims = src.mesh !== undefined ? (this.meshPrimitives[src.mesh] ?? []) : [];

      const outIdx = this.model.nodes.length;
      this.nodeMap.set(srcIdx, outIdx);

      const node: ModelNode = {
        name: src.name || `Node_${srcIdx}`,
        parent: mappedParent,
        translation,
        rotation,
        scale,
      };
      if (prims.length >= 1) {
        node.mesh = prims[0].meshIndex;
        node.material = prims[0].materialIndex;
        if (src.skin !== undefined) node.skin = src.skin;
      }
      this.model.nodes.push(node);

      // Extra primitives become identity child nodes under the mesh node so each keeps its own material.
      for (let p = 1; p < prims.length; p++) {
        const sub: ModelNode = {
          name: `${node.name}_prim_${p}`,
          parent: outIdx,
          translation: vec3.create(),
          rotation: quat.create(),
          scale: vec3.fromValues(1, 1, 1),
          mesh: prims[p].meshIndex,
          material: prims[p].materialIndex,
          skin: src.skin,
        };
        this.model.nodes.push(sub);
      }
    }
  }

  private readSkins(): void {
    const skins = this.doc.skins ?? [];
    for (const skin of skins) {
      const joints = skin.joints.map((j) => this.nodeMap.get(j) ?? 0);
      let inverseBindMatrices: mat4[];
      if (skin.inverseBindMatrices !== undefined) {
        inverseBindMatrices = this.reader.readMat4(skin.inverseBindMatrices);
      } else {
        inverseBindMatrices = joints.map(() => mat4.create());
      }
      const entry: ModelSkin = { joints, inverseBindMatrices };
      this.model.skins.push(entry);
    }
  }

  private readAnimations(): void {
    const animations = this.doc.animations ?? [];
    for (let a = 0; a < animations.length; a++) {
      const anim = animations[a];
      const channels: AnimationChannel[] = [];
      for (const ch of anim.channels ?? []) {
        const path = ch.target.path;
        if (path !== 'translation' && path !== 'rotation' && path !== 'scale') continue;
        if (ch.target.node === undefined) continue;
        const mappedNode = this.nodeMap.get(ch.target.node);
        if (mappedNode === undefined) continue;
        const sampler = anim.samplers?.[ch.sampler];
        if (!sampler) continue;

        const times = this.reader.readFloat32(sampler.input);
        const values = this.reader.readFloat32(sampler.output);
        const interpolation: AnimationInterpolation = sampler.interpolation ?? 'LINEAR';

        channels.push({
          target: this.model.nodes[mappedNode].name,
          property: path as AnimatedProperty,
          times,
          values,
          interpolation,
        });
      }
      if (channels.length) {
        this.model.clips.push(new AnimationClip(anim.name || `Animation_${a}`, channels));
      }
    }
  }

  private static decomposeNodeTransform(src: GltfNode): { translation: vec3; rotation: quat; scale: vec3 } {
    if (src.matrix && src.matrix.length === 16) {
      const m = mat4.fromValues(
        src.matrix[0], src.matrix[1], src.matrix[2], src.matrix[3],
        src.matrix[4], src.matrix[5], src.matrix[6], src.matrix[7],
        src.matrix[8], src.matrix[9], src.matrix[10], src.matrix[11],
        src.matrix[12], src.matrix[13], src.matrix[14], src.matrix[15],
      );
      const translation = mat4.getTranslation(vec3.create(), m);
      const scale = mat4.getScaling(vec3.create(), m);
      // Remove scale before extracting rotation so non-uniform scale does not skew the quaternion.
      const sx = scale[0] || 1;
      const sy = scale[1] || 1;
      const sz = scale[2] || 1;
      const rotMat = mat3.fromValues(
        m[0] / sx, m[1] / sx, m[2] / sx,
        m[4] / sy, m[5] / sy, m[6] / sy,
        m[8] / sz, m[9] / sz, m[10] / sz,
      );
      const rotation = quat.normalize(quat.create(), quat.fromMat3(quat.create(), rotMat));
      return { translation, rotation, scale };
    }
    const translation = src.translation
      ? vec3.fromValues(src.translation[0], src.translation[1], src.translation[2])
      : vec3.create();
    const rotation = src.rotation
      ? quat.fromValues(src.rotation[0], src.rotation[1], src.rotation[2], src.rotation[3])
      : quat.create();
    const scale = src.scale
      ? vec3.fromValues(src.scale[0], src.scale[1], src.scale[2])
      : vec3.fromValues(1, 1, 1);
    return { translation, rotation, scale };
  }

  private static mimeFromPath(path: string): string {
    const lower = path.toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.webp')) return 'image/webp';
    return 'image/png';
  }
}
