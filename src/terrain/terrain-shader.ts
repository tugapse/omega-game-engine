// The shader of one terrain chunk: terrain.frag over the default vertex
// shader. Every chunk has its own (a shader holds its mesh's buffers), but
// they share one compiled program per context and set of defines. It binds
// the material's texture arrays and the chunk's own splat textures. With
// `cave`, it draws a cave's walls instead (no chunk, no painting): the
// CAVE define of terrain.frag.
import { EngineQuality } from '../core/render/engine-quality';
import { Camera } from '../entities/camera';
import { ShaderUniformsEnum } from '../enums/shader-uniforms.enum';
import { LitShader } from '../shaders/lit-shader';
import { Shader } from '../shaders/shader';
import { ShaderSources } from '../shaders/shader-sources';
import { TerrainChunkData } from './terrain-data';
import { TerrainMaterial } from './terrain-material';

/** Texture units: the layers' colours and normals, the two splats, then the biome map. */
export const TERRAIN_UNITS = { albedo: 7, normal: 8, splat0: 9, splat1: 10, biome: 11 };

const NO_BIOME_MASKS = new Float32Array(8 * 4).fill(1);

/** The caves near a chunk, as terrain.frag takes them. */
export interface CaveShapeUniforms { a: Float32Array; b: Float32Array; group: Float32Array; noise: Float32Array; count: number }

const programs = new Map<WebGL2RenderingContext, Map<string, Promise<WebGLProgram | null>>>();

/**
 * Represents the shader program used for rendering a single terrain chunk.
 * It manages compilation variants based on material properties (like triplanar or cave presence)
 * and handles the loading of chunk-specific data like splats and biome maps into the GPU.
 */
export class TerrainShader extends LitShader {
  protected override _className = 'TerrainShader';

  /**
   * @deprecated The scene's `renderPipeline.settings.terrainDetailDistance`
   * (saved) or `EngineQuality.host.terrainDetailDistance` (the host's, not
   * saved). Reads the distance in use; setting it sets the host's.
   * @returns {number} The current terrain detail distance.
   */
  public static get detailDistance(): number { return EngineQuality.terrainDetailDistance; }
  /**
   * Sets the host's terrain detail distance.
   * @param {number} metres The new detail distance in meters.
   */
  public static set detailDistance(metres: number) { EngineQuality.host.terrainDetailDistance = metres; }

  /** World height of the terrain's origin (the height rules count from it). */
  public baseY = 0;

  /** Darkest at this depth below the ground (m), for caves. */
  public caveDarkDepth = 14;
  /** How dark a cave gets there (0 to 1). */
  public caveDarkness = 0.9;

  /**
   * The caves near the chunk, in terrain space (CaveShape.pack): the ground on
   * the edges of holes is cut where it is in their air. None by default.
   * @returns {CaveShapeUniforms | null} The cave shape uniforms, or null if none exist.
   */
  public get caveShapes(): CaveShapeUniforms | null { return this._caveShapes; }
  /**
   * Sets the cave shape uniforms and triggers a recompile if the presence of caves changes.
   * @param {CaveShapeUniforms | null} shapes The cave shape data.
   */
  public set caveShapes(shapes: CaveShapeUniforms | null) {
    const had = !!this._caveShapes?.count, has = !!shapes?.count;
    this._caveShapes = shapes;
    // The cut (and its discard) is a variant of the program, compiled only where there are caves.
    if (had !== has && this._initialized) this.recompile();
  }
  private _caveShapes: CaveShapeUniforms | null = null;

  /** The terrain's model matrix (for CaveShape.pack, in terrain space). */
  public terrainMatrix: ArrayLike<number> | null = null;

  /** Whether the program in use has the TRIPLANAR define. */
  private compiledTriplanar = false;
  /** The number of layers the program in use was compiled for. */
  private compiledLayers = 0;

  private get layerCount(): number {
    return Math.min(Math.max(this.material.layers.length, 1), 8);
  }

  private splatTextures: [WebGLTexture | null, WebGLTexture | null] = [null, null];
  private splatVersion = -1;
  private biomeTexture: WebGLTexture | null = null;
  private biomeVersion = -1;
  private biomeSize = 1;

  /**
   * Creates an instance of TerrainShader.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context.
   * @param {TerrainMaterial} material The material defining the terrain properties.
   * @param {TerrainChunkData} [chunk] Optional data specific to this terrain chunk.
   * @param {boolean} [cave=false] Whether this chunk is rendering cave geometry instead of terrain.
   */
  constructor(gl: WebGL2RenderingContext, public override material: TerrainMaterial, public chunk?: TerrainChunkData, public readonly cave = false) {
    super(gl, material);
    this.fragUri = ShaderSources.frag.terrain;
    this.vertexUri = ShaderSources.vertex.default;
  }

  /**
   * Initializes the shader program, compiling it based on the current set of defines
   * (INSTANCED, TRIPLANAR, CAVE, CAVE_CUT). It uses a shared program mechanism across chunks
   * sharing the same variant.
   * @returns {Promise<boolean>} True if initialization succeeded, false otherwise.
   */
  override async initialize(): Promise<boolean> {
    if (this._initialized) return true;
    this.compiledTriplanar = this.triplanar;
    this.compiledLayers = this.layerCount;
    // Drawn instanced (InstancedMeshRendererBehaviour adds it before initialising): kept.
    const instanced = this.defines.includes('INSTANCED');
    this.defines = [
      `LAYERS ${this.compiledLayers}`,
      ...(instanced ? ['INSTANCED'] : []),
      ...(this.compiledTriplanar ? ['TRIPLANAR'] : []),
      ...(this.cave ? ['CAVE'] : []),
      ...(!this.cave && this._caveShapes?.count ? ['CAVE_CUT'] : []),
    ];
    const key = this.defines.join(',');
    let byKey = programs.get(this.gl);
    if (!byKey) { byKey = new Map(); programs.set(this.gl, byKey); }
    let pending = byKey.get(key);
    if (!pending) {
      // The program in use (on a recompile) is shared by every chunk of its variant: compiling the new one must not delete it.
      this.usesSharedProgram = true;
      pending = super.initialize().then((ok) => {
        this.usesSharedProgram = true;
        return ok ? this._shaderProgram : null;
      });
      byKey.set(key, pending);
      return !!(await pending);
    }
    const program = await pending;
    if (!program) return false;
    this._shaderProgram = program;
    this._initialized = true;
    return true;
  }

  /**
   * @returns {boolean} The material's triplanar setting, potentially overridden by engine quality settings.
   */
  get triplanar(): boolean {
    return EngineQuality.pick(this.material.triplanar, 'triplanar');
  }

  /**
   * Forces a recompile of the shader program if the material properties (like triplanar) have changed.
   */
  override recompile(): void {
    this._initialized = false;
    void this.initialize();
  }

  /**
   * Activates the shader program for use. If a variant is compiling, this uses the currently
   * bound program to ensure rendering continuity.
   */
  override use(): void {
    if (this._shaderProgram) this.gl.useProgram(this._shaderProgram);
  }

  /**
   * Uploads all necessary data (material uniforms, texture bindings, chunk-specific data)
   * to the active shader program for the current frame.
   */
  override loadDataIntoShader(): void {
    if (!this.material || !this._shaderProgram) return;
    // The host's triplanar or the number of layers changed: one recompile (programs are shared per defines), this frame drawn as before.
    if (this._initialized && (this.triplanar !== this.compiledTriplanar || this.layerCount !== this.compiledLayers)) this.recompile();
    Shader.prototype.loadDataIntoShader.call(this);
    const gl = this.gl;
    const m = this.material;
    const state = this.programState;
    const loc = (name: string) => state.uniform(name);

    const u = m.uniforms();
    this.setVec4Array('u_layerTiling', u.tiling);
    this.setVec4Array('u_layerHeight', u.height);
    this.setVec4Array('u_layerSlope', u.slope);
    this.setVec4Array('u_layerTint', u.tint);
    this.setFloat('u_heightBlend', m.heightBlend);
    this.setFloat('u_macroVariation', m.macroVariation);
    this.setFloat('u_terrainBaseY', this.baseY);
    this.setVec4Array('u_brush', m.brush);
    this.setFloat('u_detailDistance', Math.max(EngineQuality.terrainDetailDistance, 1));
    if (!this.cave) {
      const c = this.caveShapes;
      this.setInt('u_caveCount', c?.count ?? 0);
      if (c?.count) {
        // From world to terrain space: the terrain's position and scale (it is not turned).
        const mm = this.terrainMatrix;
        gl.uniform4f(loc('u_caveFrame'), mm ? mm[12] : 0, mm ? mm[13] : 0, mm ? mm[14] : 0, mm ? 1 / (Math.hypot(mm[0], mm[1], mm[2]) || 1) : 1);
        this.setVec4Array('u_caveA[0]', c.a);
        this.setVec4Array('u_caveB[0]', c.b);
        gl.uniform1fv(loc('u_caveGroup[0]'), c.group);
        gl.uniform2fv(loc('u_caveNoise[0]'), c.noise);
      }
    }
    if (this.cave) {
      const [wall, floor] = TerrainShader.caveLayers(m);
      gl.uniform2i(loc('u_caveLayers'), wall, floor);
      this.setVec2('u_caveDark', [this.caveDarkDepth, this.caveDarkness]);
    }
    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);

    const arrays = m.textures(gl);
    arrays.albedo.bind(TERRAIN_UNITS.albedo);
    this.setInt('u_layerAlbedo', TERRAIN_UNITS.albedo);
    arrays.normal.bind(TERRAIN_UNITS.normal);
    this.setInt('u_layerNormal', TERRAIN_UNITS.normal);

    this.updateSplat();
    gl.activeTexture(gl.TEXTURE0 + TERRAIN_UNITS.splat0);
    gl.bindTexture(gl.TEXTURE_2D, this.splatTextures[0]);
    this.setInt('u_splat0', TERRAIN_UNITS.splat0);
    gl.activeTexture(gl.TEXTURE0 + TERRAIN_UNITS.splat1);
    gl.bindTexture(gl.TEXTURE_2D, this.splatTextures[1]);
    this.setInt('u_splat1', TERRAIN_UNITS.splat1);

    this.updateBiome();
    gl.activeTexture(gl.TEXTURE0 + TERRAIN_UNITS.biome);
    gl.bindTexture(gl.TEXTURE_2D, this.biomeTexture);
    this.setInt('u_biomeMap', TERRAIN_UNITS.biome);
    this.setFloat('u_biomeMapSize', this.biomeSize);
    // Caves and chunks without a map: every layer allowed.
    this.setVec4Array('u_layerBiome', !this.cave && this.chunk?.biomeMap ? m.biomeLayers : NO_BIOME_MASKS);
  }

  /**
   * Uploads the chunk's biome map texture if it has changed since the last frame.
   * Creates the texture if it doesn't exist.
   */
  private updateBiome(): void {
    const gl = this.gl;
    if (!this.biomeTexture) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.biomeTexture = t;
      this.biomeVersion = -1;
    }
    const map = this.cave ? null : this.chunk?.biomeMap ?? null;
    const version = map ? this.chunk!.biomeVersion : -2;
    if (version === this.biomeVersion) return;
    const size = map ? Math.round(Math.sqrt(map.length / 4)) : 1;
    gl.bindTexture(gl.TEXTURE_2D, this.biomeTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, map ?? new Uint8Array([255, 0, 0, 0]));
    this.biomeSize = size;
    this.biomeVersion = version;
  }

  /**
   * Uploads the chunk's splat textures if they have changed since the last frame.
   * Creates the textures if they don't exist.
   */
  private updateSplat(): void {
    const gl = this.gl;
    const size = this.chunk?.settings.splatResolution ?? 1;
    if (!this.splatTextures[0]) {
      for (let k = 0; k < 2; k++) {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.splatTextures[k] = t;
      }
      this.splatVersion = -1;
    }
    const version = this.chunk?.splatVersion ?? 0;
    if (version === this.splatVersion) return;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (let k = 0; k < 2; k++) {
      gl.bindTexture(gl.TEXTURE_2D, this.splatTextures[k]);
      const data = this.chunk ? this.chunk.splat[k] : new Uint8Array(4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }
    this.splatVersion = version;
  }

  /**
   * Releases resources associated with the shader (no specific cleanup needed here).
   */
  override release(): void {}

  /**
   * Cleans up all GPU resources (textures) and resets the shader program reference.
   */
  override destroy(): void {
    for (const t of this.splatTextures) if (t) this.gl.deleteTexture(t);
    this.splatTextures = [null, null];
    if (this.biomeTexture) this.gl.deleteTexture(this.biomeTexture);
    this.biomeTexture = null;
    // The program is shared: only the buffers go.
    this._shaderProgram = undefined as unknown as WebGLProgram;
    super.destroy();
  }

  /**
   * Determines the appropriate rock layer for cave walls and the dirt/gravel layer for cave floors
   * based on the terrain material's layer definitions.
   *
   * @param {TerrainMaterial} m The terrain material containing layer definitions.
   * @returns {[number, number]} A tuple containing [wallLayerIndex, floorLayerIndex].
   */
  static caveLayers(m: TerrainMaterial): [number, number] {
    const count = Math.min(m.layers.length, 8);
    const find = (...kinds: string[]) => m.layers.slice(0, count).findIndex((l) => kinds.includes(l.ground));
    const wall = Math.max(find('rock'), 0);
    const floor = find('dirt', 'gravel');
    return [wall, floor < 0 ? wall : floor];
  }
}

