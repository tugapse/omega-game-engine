// The terrain's material: its layers (textures and rules) and how they blend.
// One material is shared by every chunk; its textures live in two texture
// arrays (colours and normals), made once per WebGL context.
import { GroundTint, LinearRgb } from './grass/ground-tint';
import { MEASURE_GRID_METRES } from './measure-grid';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import type { LoadedImage } from '../core/resources/resource-loader';
import { Resources } from '../core/resources/resources';
import { LitMaterial } from '../materials/lit-material';
import { TextureArray } from '../textures/texture-array';
import { MAX_TERRAIN_LAYERS } from './terrain-data';
import { TerrainLayer, TerrainLayers } from './terrain-rules';
import { GroundTexture, GroundTextures } from './terrain-textures';

/**
 * A map to cache generated ground textures, ensuring each unique texture combination
 * (kind and size) is only created once.
 * @type {Map<string, GroundTexture>}
 */
const generated = new Map<string, GroundTexture>();

/** The textures of every layer. */
export interface TerrainTextures {
  albedo: TextureArray;
  normal: TextureArray;
}

/** The average colours of the images that loaded. */
const imageTints = new Map<string, LinearRgb>();

/** Texels along the guide's grid: its numbers are read from afar. */
const GUIDE_SIZE = 1024;

/**
 * Represents the material properties for terrain rendering, inheriting from LitMaterial.
 * Manages layer definitions, blending parameters, and texture array generation for WebGL.
 * @extends LitMaterial
 */
export class TerrainMaterial extends LitMaterial {
  protected override _className = 'TerrainMaterial';

  /**
   * Creates an instance of TerrainMaterial.
   * @returns {TerrainMaterial} A new instance of TerrainMaterial.
   */
  static override instanciate(): TerrainMaterial {
    return new TerrainMaterial();
  }

  /**
   * @property {TerrainLayer[]} layers The array defining the terrain layers, including rules and textures.
   */
  public layers: TerrainLayer[] = TerrainLayers.defaults();
  /**
   * @property {number} heightBlend Controls how much texture heights influence the blending between layers (0 is a plain mix).
   */
  public heightBlend = 0.3;
  /**
   * @property {number} macroVariation Controls the variation of large patches (0 to 1), against visible tiling.
   */
  public macroVariation = 0.3;
  /**
   * @property {boolean} triplanar If true, projects textures from the sides on steep slopes.
   */
  public triplanar = true;
  /** Draws the layers that have a `depth` with it, near the camera. Costs up to 20 reads more a pixel there. */
  public parallax = true;
  /**
   * @property {[number, number, number, number]} brush Defines the editing brush parameters: world x, z, radius, shown (1/0). This is not saved.
   */
  public brush: [number, number, number, number] = [0, 0, 0, 0];
  /**
   * Shows a grid with its metres in place of the layers: a guide for whoever makes the scene. Not saved, so never in a game.
   */
  public guide = false;
  /**
   * @property {Float32Array} biomeLayers A per-layer vec4 array indicating where each biome allows the rules to place it (Biomes.packLayers). Set by terrain from its biomes; not saved.
   */
  public biomeLayers: Float32Array = new Float32Array(MAX_TERRAIN_LAYERS * 4).fill(1);
  /**
   * @property {number} textureSize The texel size for each layer's textures.
   */
  public textureSize = 512;

  /**
   * @property {number} textureVersion Increments when the layer textures must be regenerated.
   */
  public textureVersion = 0;
  /**
   * @property {number} version Increments on any change to the material's rules or parameters.
   */
  public version = 0;

  /**
   * Stores texture arrays per WebGL context to avoid redundant creation.
   * @private
   */
  private arrays = new Map<WebGL2RenderingContext, { version: number; albedo: TextureArray; normal: TextureArray }>();
  /** The grid of the guide, per context: one texture for every layer. */
  private guides = new Map<WebGL2RenderingContext, TerrainTextures>();
  /** What the layers are while the guide shows. */
  private guidePacked: { count: number; data: ReturnType<typeof TerrainLayers.packUniforms> } | null = null;
  /**
   * Stores the packed uniform data for the shader, cached based on the material version.
   * @private
   */
  private packed: { version: number; data: ReturnType<typeof TerrainLayers.packUniforms> } | null = null;

  /**
   * Initializes the TerrainMaterial.
   * @constructor
   */
  constructor() {
    super();
    this._serializationIgnoreKeys.push('arrays', 'packed', 'textureVersion', 'version', 'brush', 'biomeLayers', 'guide', 'guides', 'guidePacked');
  }

  /**
   * Called when material properties change. Increments the version counters.
   * @param {boolean} [textures=false] True if the layer textures themselves have changed.
   * @returns {void}
   */
  changed(textures = false): void {
    this.version++;
    if (textures) this.textureVersion++;
  }

  /**
   * Retrieves the uniform data packed for the shader based on the current layer configuration.
   * @returns {ReturnType<typeof TerrainLayers.packUniforms>} The packed uniform data.
   */
  uniforms(): ReturnType<typeof TerrainLayers.packUniforms> {
    if (this.guide) return this.guideUniforms();
    if (!this.packed || this.packed.version !== this.version) this.packed = { version: this.version, data: TerrainLayers.packUniforms(this.layers) };
    return this.packed.data;
  }

  /**
   * Retrieves or generates the texture arrays for a given WebGL context.
   * @param {WebGL2RenderingContext} gl The WebGL context.
   * @returns {{ albedo: TextureArray; normal: TextureArray }} An object containing the albedo and normal texture arrays.
   */
  textures(gl: WebGL2RenderingContext): TerrainTextures {
    if (this.guide) return this.guideTextures(gl);
    let t = this.arrays.get(gl);
    if (t && t.version === this.textureVersion) return t;
    t?.albedo.destroy();
    t?.normal.destroy();
    const count = Math.max(1, Math.min(this.layers.length, MAX_TERRAIN_LAYERS));
    const size = this.textureSize;
    const albedo = new TextureArray(gl, size, count);
    const normal = new TextureArray(gl, size, count);
    this.layers.slice(0, count).forEach((layer, i) => {
      const g = TerrainMaterial.groundTexture(layer.ground, size);
      albedo.setLayer(i, g.albedo);
      normal.setLayer(i, g.normal);
      if (layer.albedoUri) void TerrainMaterial.loadInto(gl, albedo, i, layer.albedoUri, true);
      if (layer.normalUri) void TerrainMaterial.loadInto(gl, normal, i, layer.normalUri);
    });
    albedo.generateMipmaps();
    normal.generateMipmaps();
    t = { version: this.textureVersion, albedo, normal };
    this.arrays.set(gl, t);
    return t;
  }

  /** Every layer keeps where its rules place it, and looks like the grid. */
  private guideUniforms(): ReturnType<typeof TerrainLayers.packUniforms> {
    const count = this.layers.length;
    if (this.guidePacked?.count !== count) {
      const grid = TerrainLayers.make('', 'grid', { tiling: MEASURE_GRID_METRES });
      this.guidePacked = { count, data: TerrainLayers.packUniforms(this.layers.map(() => grid)) };
    }
    return this.guidePacked.data;
  }

  /** One texture: an array gives its last to the layers past it. */
  private guideTextures(gl: WebGL2RenderingContext): TerrainTextures {
    let t = this.guides.get(gl);
    if (!t) {
      const grid = TerrainMaterial.groundTexture('grid', GUIDE_SIZE);
      t = { albedo: new TextureArray(gl, GUIDE_SIZE, 1), normal: new TextureArray(gl, GUIDE_SIZE, 1) };
      t.albedo.setLayer(0, grid.albedo);
      t.normal.setLayer(0, grid.normal);
      t.albedo.generateMipmaps();
      t.normal.generateMipmaps();
      this.guides.set(gl, t);
    }
    return t;
  }

  /**
   * Serializes the material state into a JSON object.
   * @returns {JsonSerializedData} The serialized material data.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      layers: this.layers.map((l) => ({ ...l, tint: [...l.tint], height: [...l.height], slope: [...l.slope] })),
      heightBlend: this.heightBlend,
      macroVariation: this.macroVariation,
      triplanar: this.triplanar,
      parallax: this.parallax,
      textureSize: this.textureSize,
    };
  }

  /**
   * Deserializes the material state from a JSON object.
   * @param {JsonSerializedData} jsonObject The data to load from.
   * @returns {Promise<void>} A promise that resolves when loading is complete.
   */
  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    await super.fromJson(jsonObject);
    const j = jsonObject as any;
    if (Array.isArray(j.layers)) this.layers = j.layers.map((l: TerrainLayer) => ({ ...l }));
    if (typeof j.heightBlend === 'number') this.heightBlend = j.heightBlend;
    if (typeof j.macroVariation === 'number') this.macroVariation = j.macroVariation;
    if (typeof j.triplanar === 'boolean') this.triplanar = j.triplanar;
    if (typeof j.parallax === 'boolean') this.parallax = j.parallax;
    if (typeof j.textureSize === 'number') this.textureSize = j.textureSize;
    this.changed(true);
  }

  /** Whether any layer that shows has a depth (the guide's grid is flat). */
  get hasDepth(): boolean {
    return !this.guide && this.layers.some((l, i) => i < MAX_TERRAIN_LAYERS && (l.depth ?? 0) > 0);
  }

  /** Changes whenever `groundColor` may. */
  get groundStamp(): string { return `${this.version}:${imageTints.size}`; }

  /** The average colour of a layer's ground, in linear light (with an image, of that image once it has loaded). */
  groundColor(index: number): LinearRgb {
    const layer = this.layers[index];
    const image = layer.albedoUri ? imageTints.get(layer.albedoUri) : undefined;
    const mean = image ?? GroundTint.ofGround(TerrainMaterial.groundTexture(layer.ground, this.textureSize));
    return [mean[0] * layer.tint[0], mean[1] * layer.tint[1], mean[2] * layer.tint[2]];
  }

  /**
   * Generates or retrieves a cached ground texture for a specific terrain layer kind and size.
   * @param {TerrainLayer['ground']} kind The kind of ground texture to generate.
   * @param {number} size The resolution size for the texture.
   * @returns {GroundTexture} The cached or newly generated ground texture.
   */
  static groundTexture(kind: TerrainLayer['ground'], size: number): GroundTexture {
    const key = `${kind}:${size}`;
    let t = generated.get(key);
    if (!t) { t = GroundTextures.create(kind, size); generated.set(key, t); }
    return t;
  }

  /**
   * Loads an image from a URI into a specific layer of a TextureArray, resizing it to the array's size.
   * It goes through the context's resource loader, so `asset://` URIs work wherever textures do.
   * @param {WebGL2RenderingContext} gl The WebGL context of the array.
   * @param {TextureArray} array The target texture array.
   * @param {number} layer The index of the layer to populate.
   * @param {string} uri The URI of the image to load.
   * @param {boolean} tint Whether to keep its average colour (`groundColor`).
   * @returns {Promise<void>} A promise that resolves when the image is loaded and set.
   */
  private static async loadInto(gl: WebGL2RenderingContext, array: TextureArray, layer: number, uri: string, tint = false): Promise<void> {
    if (typeof document === 'undefined') return;
    let img: LoadedImage;
    try { img = await Resources.for(gl).loadImage(uri); } catch (error) { console.warn(`Terrain: could not load ${uri}`, error); return; }
    try {
      // The layers changed while it loaded: new arrays took this one's place.
      if (!array.glTexture) return;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = array.size;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, array.size, array.size);
      const pixels = ctx.getImageData(0, 0, array.size, array.size).data;
      if (tint) imageTints.set(uri, GroundTint.of(pixels));
      array.setLayer(layer, pixels);
      array.generateMipmaps();
    } finally {
      if ('close' in img) img.close();
    }
  }
}

