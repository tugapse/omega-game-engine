/**
 * @file terrain-chunk-renderer.ts
 * @description Implements the rendering logic for a single terrain chunk, managing vertex and index buffer generation based on terrain height data and camera distance for Level of Detail (LOD) selection.
 */
// Draws one terrain chunk. Its vertex buffers are written straight from the
// chunk's heights (no MeshData), again whenever the heights change, and it has
// one index buffer per level of detail, picked before each frame by the
// camera's distance. The shadow pass draws the same buffers and count. The
// index buffers are made again when the chunk's holes change.
import { vec3 } from 'gl-matrix';
import { MeshRendererBehaviour } from '../behaviours/renderer/mesh-renderer-behaviour';
import { MeshData } from '../core/mesh';
import { Sphere } from '../core/render/culling';
import { MeshUpload } from '../core/render/mesh-upload';
import { EngineQuality } from '../core/render/engine-quality';
import { Camera } from '../entities/camera';
import { TerrainChunkData, TerrainGrid } from './terrain-data';
import { TerrainShader } from './terrain-shader';
import { TERRAIN_LODS, ChunkMesh } from './terrain-mesh';

/**
 * @class TerrainChunkRenderer
 * @description Renders a single terrain chunk using mesh rendering behavior. It handles LOD selection, vertex buffer updates based on height changes, and index buffer updates based on hole changes.
 * @extends MeshRendererBehaviour
 */
export class TerrainChunkRenderer extends MeshRendererBehaviour {
  protected override _className = 'TerrainChunkRenderer';
  override statsGroup = 'ground';

  /**
   * @property {number[]} lodDistances - Distances (m) up to which levels 0, 1, 2 are drawn; level 3 beyond.
   */
  public lodDistances: number[] = [128, 256, 512];
  /**
   * @property {number} skirtDepth - How far the skirt hangs below the border (m).
   */
  public skirtDepth = 4;
  /**
   * @property {number} lod - The level of detail drawn this frame.
   */
  public lod = 0;

  private positions: Float32Array;
  private normals: Float32Array;
  private uvs: Float32Array;
  /** Its mesh's buffers: the indices change with the level of detail. */
  private buffers = MeshUpload.none();
  private lodBuffers: (WebGLBuffer | null)[] = [];
  private lodCounts: number[] = [];
  private builtVersion = -1;
  private builtHoles = -1;
  private version = 0;
  private bounds: [number, number] = [0, 0];

  /**
   * @constructor
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @param {TerrainGrid} grid - The terrain grid containing chunk data.
   * @param {TerrainChunkData} chunk - The specific terrain chunk data to render.
   */
  constructor(gl: WebGL2RenderingContext, public readonly grid: TerrainGrid, public readonly chunk: TerrainChunkData) {
    super(gl);
    const count = ChunkMesh.vertexCount(chunk.resolution);
    this.positions = new Float32Array(count * 3);
    this.normals = new Float32Array(count * 3);
    this.uvs = new Float32Array(count * 2);
    // Only the index list's length is read from the mesh data (not saved).
    this.mesh.meshData = new MeshData([], [], [], []);
  }

  /**
   * @returns {boolean} Always returns false as this renderer does not serialize its mesh data.
   */
  override get serializesMesh(): boolean {
    return false;
  }

  /**
   * @returns {number} The index count for the currently selected LOD.
   */
  override get indexCount(): number {
    return this.lodCounts[this.lod] ?? 0;
  }

  /**
   * @returns {number} The deformation version of the chunk.
   */
  override get deformationVersion(): number {
    return this.version;
  }

  /**
   * @method initializeShader
   * @description Initializes the shader program, sets up necessary buffers (position, normal, UV, and all LOD index buffers), and performs an initial refresh.
   */
  protected override initializeShader(): void {
    if (!this.shader) return;
    const gl = this._gl;
    void this.shader.initialize(this.variant);
    this.dropLods();
    for (let l = 0; l < TERRAIN_LODS; l++) this.lodBuffers.push(gl.createBuffer());
    this.buffers = {
      ...MeshUpload.none(), position: gl.createBuffer(), normal: gl.createBuffer(), uv: gl.createBuffer(),
      indices: this.lodBuffers[this.lod] ?? null, indexType: gl.UNSIGNED_INT,
    };
    this.gpuMesh.use(this.buffers);
    this.builtVersion = -1;
    this.builtHoles = -1;
    this.refresh();
  }

  /**
   * @method writeIndices
   * @description Writes the index buffer for every level of detail, excluding any holes defined in the chunk data.
   */
  private writeIndices(): void {
    const gl = this._gl;
    for (let l = 0; l < TERRAIN_LODS; l++) {
      const idx = ChunkMesh.indices(this.chunk.resolution, l, this.chunk.holes);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.lodBuffers[l]);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      this.lodCounts[l] = idx.length;
    }
    this.builtHoles = this.chunk.holeVersion;
  }

  /**
   * @method refresh
   * @description Rewrites the vertex buffers if the chunk's heights have changed since the last update, or rewrites index buffers if the chunk's holes have changed.
   * @param {boolean} [force=false] - If true, forces a refresh regardless of version checks.
   */
  public refresh(force = false): void {
    if (!this.shader) return;
    if (force || this.builtHoles !== this.chunk.holeVersion) {
      this.writeIndices();
      this.version++;
    }
    if (!force && this.builtVersion === this.chunk.heightVersion) return;
    const gl = this._gl;
    ChunkMesh.fillVertices(this.grid, this.chunk, this.skirtDepth, this.positions, this.normals, this.uvs);
    const b = this.buffers;
    const upload = (buf: WebGLBuffer | null, data: Float32Array) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    };
    upload(b.position, this.positions);
    upload(b.normal, this.normals);
    upload(b.uv, this.uvs);
    this.bounds = this.chunk.heightBounds();
    this.builtVersion = this.chunk.heightVersion;
    this.version++;
  }

  /**
   * @method beforeRender
   * @description Called before rendering. It refreshes the chunk data, updates shader uniforms (like base Y and terrain matrix), calculates the appropriate LOD based on camera distance, and sets the correct index buffer.
   */
  override beforeRender(): void {
    this.refresh();
    if (!this.shader || !this.parent) return;
    if (this.shader instanceof TerrainShader) {
      this.shader.baseY = this.parent.transform.modelMatrix[13];
      // The chunk's parent is the terrain: caves are in its space.
      this.shader.terrainMatrix = this.parent.transform.parent?.modelMatrix ?? null;
    }
    // The host's LOD bias stretches every distance (dividing the camera's distance does the same, without a list).
    const bias = Math.max(EngineQuality.scale(1, 'terrainLodBias'), 0.01);
    const lod = ChunkMesh.chooseLod(this.distanceTo(Camera.mainCamera?.transform.worldPosition) / bias, this.lodDistances);
    if (lod !== this.lod) {
      this.lod = lod;
      this.version++;
    }
    this.buffers.indices = this.lodBuffers[this.lod] ?? null;
  }

  /**
   * @method distanceTo
   * @description Calculates the distance in meters from a given world point to the nearest point on the chunk's bounding box.
   * @param {vec3 | undefined} point - The world point to measure distance from.
   * @returns {number} The calculated distance.
   */
  public distanceTo(point: vec3 | undefined): number {
    if (!point || !this.parent) return 0;
    const m = this.parent.transform.modelMatrix;
    const size = this.chunk.size;
    // The box in world space, assuming the terrain is not rotated (scale and
    // translation only): good enough to pick a level of detail.
    const x0 = m[12], y0 = m[13] + this.bounds[0] * m[5], z0 = m[14];
    const x1 = x0 + size * m[0], y1 = m[13] + this.bounds[1] * m[5], z1 = z0 + size * m[10];
    const dx = Math.max(Math.min(x0, x1) - point[0], 0, point[0] - Math.max(x0, x1));
    const dy = Math.max(Math.min(y0, y1) - point[1], 0, point[1] - Math.max(y0, y1));
    const dz = Math.max(Math.min(z0, z1) - point[2], 0, point[2] - Math.max(z0, z1));
    return Math.hypot(dx, dy, dz);
  }

  /**
   * @method worldBounds
   * @description Calculates the world-space bounding sphere for the chunk.
   * @param {Sphere} out - The sphere object to populate with the bounds.
   * @returns {boolean} True if the chunk has a parent and bounds could be calculated, false otherwise.
   */
  override worldBounds(out: Sphere): boolean {
    if (!this.parent) return false;
    const [lo, hi] = this.bounds;
    const half = this.chunk.size / 2;
    const local = vec3.fromValues(half, (lo + hi) / 2, half);
    const m = this.parent.transform.modelMatrix;
    vec3.transformMat4(out.center, local, m);
    const scale = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
    out.radius = Math.hypot(half, (hi - lo) / 2 + this.skirtDepth, half) * scale;
    return true;
  }

  /**
   * @method destroy
   * @description Cleans up all associated WebGL buffers and resources when the renderer is destroyed.
   */
  override destroy(): void {
    this.dropLods();
    super.destroy();
  }

  /** Frees the index buffers of every level of detail (the mesh frees only those it has). */
  private dropLods(): void {
    this.buffers.indices = null;
    for (const b of this.lodBuffers) if (b) this._gl.deleteBuffer(b);
    this.lodBuffers = [];
    this.lodCounts = [];
  }
}
