// A baked prop ready to draw: its meshes (variants × levels of detail) as
// packed meshes straight from the file's bytes, its atlas textures (albedo, normal map)
// and a material, and the numbers the terrain needs (footprint, collision, wind...).
import { Color } from '../core/color';
import { PackedMeshData } from '../core/packed-mesh';
import type { LoadedImage, ResourceLoader } from '../core/resources/resource-loader';
import { LitMaterial } from '../materials/lit-material';
import { Texture, TextureWrapMode } from '../textures/texture';
import { PropBin, PropBinHeader, PropBinFile } from './prop-bin-reader';
import type { PropImpostor } from './impostor/impostor-baker';
import { SharedMeshes } from '../core/render/mesh-buffers';

/**
 * A baked prop, read and ready to draw.
 * @interface
 */
export interface PropSet {
  /** Where it was loaded from. */
  uri: string;
  /** The header information read from the prop bin file. */
  header: PropBinHeader;
  /** The meshes by variant, then level of detail (0 the finest). */
  lods: PackedMeshData[][];
  /** The atlas, or null when the file has none (or it is still loading). */
  texture: Texture | null;
  /** The normal map atlas, or null when the file has none (or it is still loading). */
  normal: Texture | null;
  /** White, with the atlas as its main texture. Shared by every renderer of the prop. */
  material: LitMaterial;
  /** What stands in for it far away, or null when it is simple enough as it is; undefined until asked for (`ImpostorBaker.of`). */
  impostor?: PropImpostor | null;
}

/**
 * Loads baked props and gives their meshes.
 * @class
 */
export class PropSets {
  /**
   * The mesh of a variant at a level of detail; a level the file lacks falls
   * back to the nearest finer one.
   * @param set The prop set containing the mesh data.
   * @param variant Wraps round the variants.
   * @param lod The level of detail requested.
   * @returns The mesh, or null for a prop without meshes.
   */
  static mesh(set: PropSet, variant: number, lod: number): PackedMeshData | null {
    if (!set.lods.length) return null;
    const levels = set.lods[((variant % set.lods.length) + set.lods.length) % set.lods.length];
    for (let l = Math.min(lod, levels.length - 1); l >= 0; l--) if (levels[l]) return levels[l];
    return null;
  }

  /**
   * The level of detail for a distance: the header's `lod` holds where levels 1... start.
   * @param header The prop's header containing LOD distance thresholds.
   * @param distance Metres from the camera.
   * @returns 0 (the finest) to `levels - 1`.
   */
  static lodAt(header: Pick<PropBinHeader, 'lod' | 'levels'>, distance: number): number {
    let lod = 0;
    for (let i = 0; i < header.lod.length && i + 1 < header.levels; i++) if (distance >= header.lod[i]) lod = i + 1;
    return lod;
  }

  /**
   * A prop's meshes and material from its read file; no texture yet (see `PropSets.loadTexture`).
   * @param bin The file, read and parsed.
   * @param uri Where it came from.
   * @returns The initialized prop set.
   */
  static fromBin(bin: PropBin, uri: string): PropSet {
    const h = bin.header;
    const lods: PackedMeshData[][] = [];
    for (let v = 0; v < h.variants; v++) {
      const levels: PackedMeshData[] = [];
      for (let l = 0; l < h.levels; l++) {
        const m = bin.mesh(v, l);
        if (m) levels[l] = PackedMeshData.fromInterleaved(m.vertices, m.indices);
      }
      if (levels.length) lods.push(levels);
    }
    const material = new LitMaterial();
    material.color = new Color(1, 1, 1, 1);
    material.specularStrength = 0.05;
    material.roughness = 0.9;
    return { uri, header: h, lods, texture: null, normal: null, material };
  }

  /**
   * Makes the atlas textures from the images in the file (albedo and, when it
   * has one, the normal map) and sets them on the prop's material.
   * @param gl The WebGL rendering context.
   * @param set The prop set to update with textures.
   * @param bin Its file, read.
   * @returns A promise that resolves when the textures are on the GPU (at once without any).
   */
  static async loadTexture(gl: WebGL2RenderingContext, set: PropSet, bin: PropBin): Promise<void> {
    // Each on its own: a normal map that cannot be read leaves the albedo.
    await Promise.all([
      PropSets.binTexture(gl, bin, set.uri, 'albedo').then((t) => { if (t) set.material.mainTex = set.texture = t; }),
      PropSets.binTexture(gl, bin, set.uri, 'normal').then((t) => { if (t) set.material.normalTex = set.normal = t; }),
    ]);
  }

  /**
   * Reads a baked prop's bytes into a prop with its texture.
   * @param gl The WebGL rendering context.
   * @param bytes The .prop.bin file data.
   * @param uri Where it came from.
   * @returns A promise that resolves with the fully loaded prop set.
   * @throws PropBinError when the bytes are not a baked prop.
   */
  static async load(gl: WebGL2RenderingContext, bytes: ArrayBuffer | Uint8Array, uri: string): Promise<PropSet> {
    const bin = PropBinFile.read(bytes);
    const set = PropSets.fromBin(bin, uri);
    try {
      await PropSets.loadTexture(gl, set, bin);
    } catch (error) {
      console.warn(`Prop ${uri}: its texture could not be read; drawn untextured.`, error);
    }
    return set;
  }

  /**
   * Frees a prop's GPU resources.
   * @param gl The WebGL rendering context.
   * @param set The prop set whose resources are to be released.
   */
  static dispose(gl: WebGL2RenderingContext, set: PropSet): void {
    for (const levels of set.lods) for (const m of levels) if (m) SharedMeshes.release(gl, m);
    set.texture?.destroy();
    set.normal?.destroy();
    if (!set.impostor) return;
    for (const m of set.impostor.meshes) SharedMeshes.release(gl, m);
    set.impostor.material.mainTex?.destroy();
    set.impostor.material.normalTex?.destroy();
  }

  /**
   * One of the file's images as a texture (not flipped: uv v = 0 is its first row), or null when it has none.
   * @private
   * @param gl The WebGL rendering context.
   * @param bin The parsed prop bin file.
   * @param uri The source URI.
   * @param name The texture type ('albedo' or 'normal').
   * @returns A promise resolving to the loaded Texture object, or null.
   */
  private static async binTexture(gl: WebGL2RenderingContext, bin: PropBin, uri: string, name: 'albedo' | 'normal'): Promise<Texture | null> {
    const png = bin.texture(name), info = bin.header.textures[name];
    if (!png || !info) return null;
    const bytes = png.slice();
    const loader: ResourceLoader = {
      loadText: () => Promise.reject(new Error('A prop texture has no text.')),
      loadImage: async () => (await createImageBitmap(new Blob([bytes], { type: info.mime || 'image/png' }))) as LoadedImage,
    };
    const texture = new Texture(gl, `${uri}#${name}`);
    texture.loader = loader;
    // An atlas: its cells must not bleed into each other at the edges.
    texture.wrapS = TextureWrapMode.CLAMP_TO_EDGE;
    texture.wrapT = TextureWrapMode.CLAMP_TO_EDGE;
    await texture.load();
    return texture;
  }
}