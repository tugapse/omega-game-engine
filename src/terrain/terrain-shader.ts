// The shader of one terrain chunk: terrain.frag over the default vertex
// shader. Every chunk has its own (a shader holds its mesh's buffers), but
// they share one compiled program per context and set of defines. It binds
// the material's texture arrays and the chunk's own splat textures. With
// `cave`, it draws a cave's walls instead (no chunk, no painting): the
// CAVE define of terrain.frag.
import { Camera } from '../entities/camera';
import { ShaderUniformsEnum } from '../enums/shader-uniforms.enum';
import { LitShader } from '../shaders/lit-shader';
import { Shader } from '../shaders/shader';
import { ShaderSources } from '../shaders/shader-sources';
import { TerrainChunkData } from './terrain-data';
import { TerrainMaterial } from './terrain-material';

/** Texture units: the layers' colours and normals, then the two splats. */
export const TERRAIN_UNITS = { albedo: 7, normal: 8, splat0: 9, splat1: 10 };

const programs = new Map<WebGL2RenderingContext, Map<string, Promise<WebGLProgram | null>>>();

export class TerrainShader extends LitShader {
  protected override _className = 'TerrainShader';

  /** World height of the terrain's origin (the height rules count from it). */
  public baseY = 0;

  /** Darkest at this depth below the ground (m), for caves. */
  public caveDarkDepth = 14;
  /** How dark a cave gets there (0 to 1). */
  public caveDarkness = 0.9;

  /**
   * The caves near the chunk, in terrain space (caveShapes): the ground on
   * the edges of holes is cut where it is in their air. None by default.
   */
  public caveShapes: { a: Float32Array; b: Float32Array; group: Float32Array; noise: Float32Array; count: number } | null = null;

  /** The terrain's model matrix (for caveShapes, in terrain space). */
  public terrainMatrix: ArrayLike<number> | null = null;

  private splatTextures: [WebGLTexture | null, WebGLTexture | null] = [null, null];
  private splatVersion = -1;

  constructor(gl: WebGL2RenderingContext, public override material: TerrainMaterial, public chunk?: TerrainChunkData, public readonly cave = false) {
    super(gl, material);
    this.fragUri = ShaderSources.frag.terrain;
    this.vertexUri = ShaderSources.vertex.default;
  }

  override async initialize(): Promise<boolean> {
    if (this._initialized) return true;
    this.defines = [...(this.material.triplanar ? ['TRIPLANAR'] : []), ...(this.cave ? ['CAVE'] : [])];
    const key = this.defines.join(',');
    let byKey = programs.get(this.gl);
    if (!byKey) { byKey = new Map(); programs.set(this.gl, byKey); }
    let pending = byKey.get(key);
    if (!pending) {
      pending = super.initialize().then((ok) => (ok ? this._shaderProgram : null));
      byKey.set(key, pending);
      return !!(await pending);
    }
    const program = await pending;
    if (!program) return false;
    this._shaderProgram = program;
    this._initialized = true;
    return true;
  }

  /** Compiles again (after changing `material.triplanar`). */
  override recompile(): void {
    this._initialized = false;
    void this.initialize();
  }

  override loadDataIntoShader(): void {
    if (!this.material || !this._shaderProgram) return;
    Shader.prototype.loadDataIntoShader.call(this);
    const gl = this.gl;
    const m = this.material;
    const prog = this._shaderProgram;
    const loc = (name: string) => gl.getUniformLocation(prog, name);

    const u = m.uniforms();
    gl.uniform1i(loc('u_layerCount'), Math.min(m.layers.length, 8));
    gl.uniform4fv(loc('u_layerTiling'), u.tiling);
    gl.uniform4fv(loc('u_layerHeight'), u.height);
    gl.uniform4fv(loc('u_layerSlope'), u.slope);
    gl.uniform4fv(loc('u_layerTint'), u.tint);
    gl.uniform1f(loc('u_heightBlend'), m.heightBlend);
    gl.uniform1f(loc('u_macroVariation'), m.macroVariation);
    gl.uniform1f(loc('u_terrainBaseY'), this.baseY);
    gl.uniform4fv(loc('u_brush'), m.brush);
    if (!this.cave) {
      const c = this.caveShapes;
      gl.uniform1i(loc('u_caveCount'), c?.count ?? 0);
      if (c?.count) {
        // From world to terrain space: the terrain's position and scale (it is not turned).
        const mm = this.terrainMatrix;
        gl.uniform4f(loc('u_caveFrame'), mm ? mm[12] : 0, mm ? mm[13] : 0, mm ? mm[14] : 0, mm ? 1 / (Math.hypot(mm[0], mm[1], mm[2]) || 1) : 1);
        gl.uniform4fv(loc('u_caveA[0]'), c.a);
        gl.uniform4fv(loc('u_caveB[0]'), c.b);
        gl.uniform1fv(loc('u_caveGroup[0]'), c.group);
        gl.uniform2fv(loc('u_caveNoise[0]'), c.noise);
      }
    }
    if (this.cave) {
      const [wall, floor] = caveLayers(m);
      gl.uniform2i(loc('u_caveLayers'), wall, floor);
      gl.uniform2f(loc('u_caveDark'), this.caveDarkDepth, this.caveDarkness);
    }
    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);

    const arrays = m.textures(gl);
    arrays.albedo.bind(TERRAIN_UNITS.albedo);
    gl.uniform1i(loc('u_layerAlbedo'), TERRAIN_UNITS.albedo);
    arrays.normal.bind(TERRAIN_UNITS.normal);
    gl.uniform1i(loc('u_layerNormal'), TERRAIN_UNITS.normal);

    this.updateSplat();
    gl.activeTexture(gl.TEXTURE0 + TERRAIN_UNITS.splat0);
    gl.bindTexture(gl.TEXTURE_2D, this.splatTextures[0]);
    gl.uniform1i(loc('u_splat0'), TERRAIN_UNITS.splat0);
    gl.activeTexture(gl.TEXTURE0 + TERRAIN_UNITS.splat1);
    gl.bindTexture(gl.TEXTURE_2D, this.splatTextures[1]);
    gl.uniform1i(loc('u_splat1'), TERRAIN_UNITS.splat1);
  }

  /** Uploads the chunk's splat if it changed (a blank one without a chunk). */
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

  override release(): void {}

  override destroy(): void {
    for (const t of this.splatTextures) if (t) this.gl.deleteTexture(t);
    this.splatTextures = [null, null];
    // The program is shared: only the buffers go.
    this._shaderProgram = undefined as unknown as WebGLProgram;
    super.destroy();
  }
}

/**
 * The layers a cave is drawn with: its walls the first rock layer, its floor
 * the first dirt or gravel one (or the walls' when there is none).
 */
export function caveLayers(m: TerrainMaterial): [number, number] {
  const count = Math.min(m.layers.length, 8);
  const find = (...kinds: string[]) => m.layers.slice(0, count).findIndex((l) => kinds.includes(l.ground));
  const wall = Math.max(find('rock'), 0);
  const floor = find('dirt', 'gravel');
  return [wall, floor < 0 ? wall : floor];
}
