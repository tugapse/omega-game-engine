import { vec3 } from 'gl-matrix';
import { COMPACT_INSTANCES, InstanceLayout, InstanceSource, Instancing } from '../../core/render/instancing';
import { Sphere, Culling } from '../../core/render/culling';
import { MeshRendererBehaviour } from './mesh-renderer-behaviour';
import { defineInspector } from '../../core/inspector/inspector-spec';
import { ShaderVariant } from '../../shaders/shader-variant';

/** What instances may ask of a shader, in the order of `variant`. */
const PARTS = ['INSTANCED', 'WIND', 'GRASS', 'PROP', 'PROP_NORMAL', 'ALPHA_CUT', 'IMPOSTOR', 'FADE', 'ROUND_LIGHT', 'GRASS_BLADES'] as const;

/** Grass made of blades (`GrassBlades`), with `tipShade` and `tipColor`; its instances are `BLADE_INSTANCES`. */
export interface BladesLook {
  /** Instances nearer than the first or further than the second (m) are not drawn. */
  range: [number, number];
  /** Where they start to shrink and where they are gone (m). */
  edge: [number, number];
  /** How many of the blades are dry (0 to 1). */
  dry: number;
}

/**
 * A mesh drawn many times in one call: each instance has a place, a turn
 * about y, width and height scales, a tint and a phase (`Instancing.pack`).
 * Set them with `setInstances`; `drawCount` draws only the first ones (put
 * the instances in a random order and fewer of them thin out evenly).
 * `wind` sways the mesh by the square of its uv's v (0 at the foot, 1 at the
 * top), and `tipShade` darkens it towards the foot (grass). Both are fixed
 * once the renderer is initialised.
 * For baked props (PackedMeshData) set `prop`: the mesh's extra values give
 * each vertex its tint, AO and wind level and phase; and `alphaCutoff` above 0
 * cuts out texels with less alpha (leaf cards), in its shadows too.
 * @extends MeshRendererBehaviour
 */
export class InstancedMeshRendererBehaviour extends MeshRendererBehaviour {
  protected override _className = 'InstancedMeshRendererBehaviour';

  static readonly inspector = defineInspector<InstancedMeshRendererBehaviour, 'total' | 'version' | 'hasBounds'>({
    namespace: 'renderer',
    fields: {
      tipShade: { header: 'Instances', range: { min: 0, max: 1, step: 0.01 }, unit: '%', label: 'Darker foot', tooltip: 'How much darker the foot of each instance is than its top' },
      alphaCutoff: { header: 'Instances', range: { min: 0, max: 1, step: 0.01 }, unit: '%', readOnly: true, label: 'Alpha cutoff', tooltip: 'Texels with less alpha are not drawn: set before it starts' },
      prop: { header: 'Instances', readOnly: true, label: 'Baked prop' },
      propNormalMap: { header: 'Instances', readOnly: true, label: 'Prop relief' },
      impostor: { header: 'Instances', readOnly: true, label: 'Impostor' },
      drawCount: { header: 'Instances', min: 0, label: 'Instances drawn' },
      total: { hidden: true },
      version: { hidden: true },
      hasBounds: { hidden: true },
    },
  });

  /** Direction (x, z), strength (m at the top) and speed, or null for none. */
  wind: [number, number, number, number] | null = null;
  /** 0 to 1: how much darker the foot is than the top; 0 for none. */
  tipShade = 0;
  /** With `tipShade`: a colour the top turns towards (r, g, b, how much 0 to 1), or null. */
  tipColor: [number, number, number, number] | null = null;
  /** The mesh is a baked prop with a_extra (tint, wind level, wind phase, AO): set before initialising. */
  prop = false;
  /** Above 0: texels with less alpha are not drawn nor cast shadows. Set before initialising. */
  alphaCutoff = 0;
  /** With `prop`: light it with the material's normal map (no tangents needed). Set before initialising. */
  propNormalMap = false;
  /** The mesh is planes with photographs of a prop (`PropImpostor`), whose normal map holds the prop's own normals. Set before initialising. */
  impostor = false;
  /**
   * Lights the mesh as a ball, with normals from its centre and not its own:
   * even light on leaf cards and impostors. The centre's height, the radius
   * and the height above the centre, in the mesh's units. Set before initialising.
   */
  roundLight: { center: number; radius: number; height: number } | null = null;
  /**
   * Dissolves each instance between two distances from the camera (m): out of
   * this look, or into it with `into`. Two looks with the same distances
   * cover each other. Set before initialising.
   */
  fade: { start: number; end: number; into: boolean } | null = null;
  /** How its instances are laid out: the renderers with numbers of their own add them after the usual ones. */
  protected get layout(): InstanceLayout {
    return COMPACT_INSTANCES;
  }
  /** The mesh is blades of grass, on the slope and in the colour of their ground. Set before initialising. */
  blades: BladesLook | null = null;
  /** How many instances to draw (all when null). */
  drawCount: number | null = null;

  private data: Float32Array = new Float32Array(0);
  private total = 0;
  private buffer: WebGLBuffer | null = null;
  private uploaded = -1;
  private version = 0;
  private readonly localBounds = Culling.sphere();
  private hasBounds = false;

  /**
   * Creates an instance of InstancedMeshRendererBehaviour.
   * @param gl The WebGL2RenderingContext.
   */
  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    this._serializationIgnoreKeys.push('data', 'buffer', 'uploaded', 'localBounds', 'parts', 'instancedVariant');
  }

  /**
   * Sets the instance data for the renderer.
   * @param data The Float32Array containing instance data.
   * @param count The number of instances to process (defaults to calculated count).
   * @param bounds Around them, in the renderer's space, when known already.
   */
  setInstances(data: Float32Array, count = Math.floor(data.length / this.layout.floats), bounds?: Sphere): void {
    this.data = data;
    this.total = Math.min(count, Math.floor(data.length / this.layout.floats));
    this.version++;
    if (bounds) {
      vec3.copy(this.localBounds.center, bounds.center);
      this.localBounds.radius = bounds.radius;
      this.hasBounds = this.total > 0;
      return;
    }
    const mesh = Culling.localSphere(this.mesh?.meshData);
    this.hasBounds = !!mesh && Instancing.bounds(this.localBounds, data, this.total, mesh);
  }

  /**
   * Gets the total number of instances available for rendering.
   * @returns The total instance count.
   */
  get instanceTotal(): number { return this.total; }

  /**
   * Gets the number of instances that will be drawn in the current frame.
   * @returns The effective draw count.
   */
  get instancesDrawn(): number { return Math.max(0, Math.min(this.drawCount ?? this.total, this.total)); }

  /** No instance to draw. */
  override get isEmpty(): boolean { return this.instancesDrawn === 0; }

  /**
   * How many instances have to be drawn for a shadow view to get all those in
   * it: the first ones, up to the last that reaches it.
   * @param _planes The view's six frustum planes, in world space.
   */
  instancesWithin(_planes: Float32Array): number { return this.instancesDrawn; }

  /**
   * Gets the current deformation version number.
   * @returns The version number.
   */
  override get deformationVersion(): number { return this.version; }

  /**
   * Gets the WebGL buffer and the count of instances to draw, useful for passes like shadows.
   * @returns An object containing the buffer and count, or null if no instances are present.
   */
  override get instancing(): InstanceSource | null {
    const buffer = this.upload();
    return buffer ? { buffer, count: this.instancesDrawn, layout: this.layout } : null;
  }

  /** Its own cutoff, or its material's. */
  override get alphaThreshold(): number {
    return this.alphaCutoff > 0 ? this.alphaCutoff : super.alphaThreshold;
  }

  /**
   * Calculates the world-space bounding sphere for all instances.
   * @param out The Sphere object to populate with the world bounds.
   * @returns True if bounds were successfully calculated, false otherwise.
   */
  override worldBounds(out: Sphere): boolean {
    if (!this.hasBounds || !this.parent) return false;
    Culling.transformSphere(out, this.localBounds, this.parent.transform.modelMatrix);
    out.radius += this.shader?.boundsMargin ?? 0;
    return true;
  }

  /** The parts of its shader it uses now. */
  override get variant(): ShaderVariant {
    const on = [true, !!this.wind, this.tipShade > 0, this.prop, this.prop && this.propNormalMap, this.alphaThreshold > 0, this.impostor, !!this.fade, !!this.roundLight, !!this.blades];
    let parts = 0;
    for (let i = 0; i < on.length; i++) if (on[i]) parts |= 1 << i;
    // Asked for on every draw: put together only when it changes.
    if (parts !== this.parts) {
      this.parts = parts;
      this.instancedVariant = ShaderVariant.of(...PARTS.filter((_, i) => on[i]));
    }
    return this.instancedVariant;
  }
  private parts = 0;
  private instancedVariant = ShaderVariant.plain;

  /**
   * Issues the draw call for the instanced mesh.
   */
  protected override issueDraw(): void {
    const shader = this.shader, count = this.instancesDrawn, buffer = this.upload(), program = shader?.shaderProgram;
    if (!shader || !count || !buffer || !program) return;
    if (this.wind) shader.setVec4('u_wind', this.wind);
    if (this.roundLight) shader.setVec3('u_round', [this.roundLight.center, this.roundLight.radius, this.roundLight.height]);
    if (this.fade) shader.setVec3('u_fade', [this.fade.start, this.fade.end, this.fade.into ? 1 : 0]);
    if (this.blades) {
      shader.setVec4('u_bladeRange', [...this.blades.range, ...this.blades.edge]);
      shader.setFloat('u_bladeDry', this.blades.dry);
    }
    if (this.tipShade > 0) {
      shader.setFloat('u_tipShade', this.tipShade);
      shader.setVec4('u_tipColor', this.tipColor ?? [0, 0, 0, 0]);
    }
    // The instances are in the vertex array the renderer bound.
    this._gl.drawElementsInstanced(this.drawPrimitiveType, this.indexCount, this.gpuMesh.indexType, 0, count);
  }

  /**
   * Cleans up GPU resources associated with this behaviour, specifically the instance buffer.
   */
  override destroy(): void {
    if (this.buffer) this._gl.deleteBuffer(this.buffer);
    this.buffer = null;
    super.destroy();
  }

  /**
   * Sends the instance data to the GPU if it has changed.
   * @returns The WebGLBuffer containing the instance data, or null if no instances exist.
   */
  private upload(): WebGLBuffer | null {
    if (!this.total) return null;
    const gl = this._gl;
    if (!this.buffer) this.buffer = gl.createBuffer();
    if (this.uploaded !== this.version) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.total * this.layout.floats) as Float32Array<ArrayBuffer>, gl.DYNAMIC_DRAW);
      this.uploaded = this.version;
    }
    return this.buffer;
  }
}