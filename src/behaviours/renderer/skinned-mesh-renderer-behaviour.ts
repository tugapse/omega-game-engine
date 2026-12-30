import { mat4, vec3 } from 'gl-matrix';
import { Sphere, Culling } from '../../core/render/culling';
import { Transform } from '../../core/transform';
import { Resources } from '../../core/resources/resources';
import { ModelData, SkinnedMeshData } from '../../core/model/model-data';
import { ShaderUniformsEnum } from '../../enums/shader-uniforms.enum';
import { JsonSerializedData } from '../../interfaces/json-serialized-data';
import { ShadowAtlasPass } from '../../core/render/pass/shadow-atlas-pass';
import { JOINT_TEXTURE_UNIT } from '../../core/render/shadow-units';
import { MeshRendererBehaviour } from './mesh-renderer-behaviour';
import { ModelPartUri } from '../../core/model/model-part-uri';
import { ShaderVariant } from '../../shaders/shader-variant';

const SKINNED = ShaderVariant.of('SKINNED'), SKINNED_CUT = SKINNED.with('ALPHA_CUT');

/**
 * Draws a mesh deformed by a skeleton (linear blend skinning on the GPU).
 *
 * The mesh comes from a model file (`meshUri`, e.g. `asset://<id>#mesh/0`)
 * and is never saved in the scene. The bones are ordinary entities, listed
 * in joint order by `boneIds`; animating them (Animator, scripts, the
 * inspector) deforms the mesh.
 *
 * Each frame, before the shadow and geometry passes, the joint matrices
 * `inverse(meshWorld) * boneWorld * inverseBind` are written into a float
 * texture (4 RGBA texels per joint) that the `SKINNED` shaders read.
 * @extends MeshRendererBehaviour
 */
export class SkinnedMeshRendererBehaviour extends MeshRendererBehaviour {
  /**
   * Creates an instance of SkinnedMeshRendererBehaviour.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context.
   * @returns {SkinnedMeshRendererBehaviour} A new instance of the renderer behaviour.
   */
  static override instanciate(gl: WebGL2RenderingContext): SkinnedMeshRendererBehaviour {
    return new SkinnedMeshRendererBehaviour(gl);
  }
  protected override _className = 'SkinnedMeshRendererBehaviour';

  // meshUri (inherited): the mesh, as a model part URI `<model uri>#mesh/<index>`.
  /** The skin (bones and bind pose): `<model uri>#skin/<index>`. */
  public skinUri = '';
  /** The bone entities' uuids, in the skin's joint order. */
  public boneIds: string[] = [];

  private bones: (Transform | null)[] = [];
  private inverseBindMatrices: mat4[] = [];
  private _jointTexture: WebGLTexture | null = null;
  private jointData = new Float32Array(0);
  private loaded = false;
  private loading: Promise<void> | null = null;
  private readonly scratch = mat4.create();
  private readonly meshInverse = mat4.create();
  /** Per joint: how far its vertices reach from it at bind time (-1: no vertices). */
  private jointReach: Float32Array = new Float32Array(0);
  private _deformationVersion = 0;

  /**
   * Creates an instance of SkinnedMeshRendererBehaviour.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context.
   */
  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    this._serializationIgnoreKeys.push('bones', 'inverseBindMatrices', '_jointTexture', 'jointData', 'loaded', 'loading', 'scratch', 'meshInverse', 'jointReach', '_deformationVersion');
  }

  /**
   * Gets the joint texture if the behaviour is loaded.
   * @returns {WebGLTexture | null} The joint texture or null if not loaded.
   */
  override get jointTexture(): WebGLTexture | null {
    return this.loaded ? this._jointTexture : null;
  }

  /** The inverse of each bone's place in the bind pose, in the order of `boneIds`; empty until it is loaded. */
  get inverseBinds(): readonly mat4[] {
    return this.inverseBindMatrices;
  }

  /**
   * Determines if the mesh data is serialized within the model file.
   * @returns {boolean} Always false for this behaviour.
   */
  override get serializesMesh(): boolean {
    return false;
  }

  /**
   * Resolves when the mesh and skin are loaded (or failed to).
   * @returns {Promise<void>} A promise that resolves when loading is complete.
   */
  whenLoaded(): Promise<void> {
    return this.loading ?? Promise.resolve();
  }

  override get variant(): ShaderVariant {
    return super.variant.has('ALPHA_CUT') ? SKINNED_CUT : SKINNED;
  }

  /**
   * Initializes the shader and starts the loading process.
   */
  protected override initializeShader(): void {
    if (!this.shader) return;
    void this.shader.initialize(this.variant);
    this.loading = this.load().catch((error) => console.error(`SkinnedMeshRenderer: cannot load ${this.meshUri}`, error));
  }

  /**
   * Loads the mesh data and skin data from the model resources.
   * @returns {Promise<void>} A promise that resolves upon successful loading.
   * @throws {Error} If the meshUri is invalid or data cannot be found.
   */
  private async load(): Promise<void> {
    const meshPart = ModelPartUri.parse(this.meshUri);
    if (!meshPart || meshPart.kind !== 'mesh') throw new Error(`meshUri "${this.meshUri}" is not <model>#mesh/<n>`);
    const model: ModelData = await Resources.for(this._gl).getModel(meshPart.modelUri);
    const meshData = model.meshes[meshPart.index] as SkinnedMeshData;
    if (!meshData) throw new Error(`${this.meshUri}: the model has no mesh ${meshPart.index}`);

    const skinPart = ModelPartUri.parse(this.skinUri);
    const skin = skinPart?.kind === 'skin' ? model.skins[skinPart.index] : undefined;
    this.inverseBindMatrices = skin?.inverseBindMatrices ?? [];

    this.mesh.meshData = meshData;
    this.gpuMesh.fill(meshData, this.drawPrimitiveType);
    this.createJointTexture(Math.max(1, this.inverseBindMatrices.length));
    this.jointReach = SkinnedMeshRendererBehaviour.jointReach(meshData, this.inverseBindMatrices);
    this.loaded = true;
    this._deformationVersion++;
  }

  /**
   * Calculates the maximum distance any vertex associated with a joint reaches from that joint's bind pose position.
   * This defines the sphere of influence for skinning.
   * @param {SkinnedMeshData} meshData The mesh data containing vertex information.
   * @param {mat4[]} inverseBinds The inverse bind matrices for each joint.
   * @returns {Float32Array} An array where each element is the joint's reach distance.
   */
  private static jointReach(meshData: SkinnedMeshData, inverseBinds: mat4[]): Float32Array {
    const reach = new Float32Array(inverseBinds.length).fill(-1);
    const bindPositions = inverseBinds.map((m) => mat4.getTranslation(vec3.create(), mat4.invert(mat4.create(), m) ?? mat4.create()));
    const { joints, weights, vertices } = meshData;
    if (!joints?.length || !weights?.length) return reach;
    for (let v = 0; v < vertices.length; v++) {
      let best = 0;
      for (let k = 1; k < 4; k++) if (weights[v * 4 + k] > weights[v * 4 + best]) best = k;
      const j = joints[v * 4 + best];
      if (j === undefined || j >= bindPositions.length) continue;
      reach[j] = Math.max(reach[j], vec3.distance(vertices[v], bindPositions[j]));
    }
    return reach;
  }

  /**
   * Calculates the world-space bounding sphere for the skinned mesh based on the current bone poses.
   * @param {Sphere} out The sphere object to populate with the bounds.
   * @returns {boolean} True if the bounds were successfully calculated, false otherwise.
   */
  override worldBounds(out: Sphere): boolean {
    if (!this.loaded || !this.parent) return false;
    if (this.bones.length !== this.boneIds.length || this.bones.some((b) => !b)) this.resolveBones();
    const scale = Culling.maxScale(this.parent.transform.modelMatrix);
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    const p = out.center;
    for (let j = 0; j < this.bones.length; j++) {
      const bone = this.bones[j];
      const r = (this.jointReach[j] ?? -1) * scale;
      if (!bone || r < 0) continue;
      mat4.getTranslation(p, bone.modelMatrix);
      minX = Math.min(minX, p[0] - r); maxX = Math.max(maxX, p[0] + r);
      minY = Math.min(minY, p[1] - r); maxY = Math.max(maxY, p[1] + r);
      minZ = Math.min(minZ, p[2] - r); maxZ = Math.max(maxZ, p[2] + r);
    }
    if (minX > maxX) return false;
    vec3.set(out.center, (minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    out.radius = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) / 2 + (this.shader?.boundsMargin ?? 0);
    return true;
  }

  /**
   * Gets the current deformation version number, used for rendering optimization.
   * @returns {number} The current deformation version.
   */
  override get deformationVersion(): number {
    return this._deformationVersion;
  }

  /**
   * Creates and initializes the WebGL texture used to store the joint transformation matrices.
   * @param {number} joints The total number of joints in the skin.
   */
  private createJointTexture(joints: number): void {
    const gl = this._gl;
    this.jointData = new Float32Array(joints * 16);
    for (let j = 0; j < joints; j++) this.jointData.set(mat4.create(), j * 16);
    this._jointTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this._jointTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, joints, 0, gl.RGBA, gl.FLOAT, this.jointData);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /**
   * Resolves the actual Transform objects for the bone IDs listed in `boneIds` by querying the scene.
   * This is called when the bones might have moved or not yet been resolved.
   */
  private resolveBones(): void {
    const scene = this.parent?.scene;
    if (!scene) return;
    this.bones = this.boneIds.map((id) => scene.getEntitieByUuid(id)?.transform ?? null);
  }

  /**
   * Updates the joint texture with the current frame's calculated joint matrices.
   * This is executed before rendering the geometry pass.
   */
  override beforeRender(): void {
    if (!this.loaded || !this._jointTexture) return;
    if (this.bones.length !== this.boneIds.length || this.bones.some((b) => !b)) this.resolveBones();

    // Matrices are recomputed lazily from the top: refresh the whole model
    // tree so a moved hip reaches every finger this frame.
    let top = this.parent.transform;
    while (top.parent) top = top.parent;
    top.updateMatrices();

    mat4.invert(this.meshInverse, this.parent.transform.modelMatrix);
    const count = Math.min(this.inverseBindMatrices.length, this.jointData.length / 16);
    let changed = false;
    for (let j = 0; j < count; j++) {
      const bone = this.bones[j];
      if (!bone) continue;
      mat4.multiply(this.scratch, this.meshInverse, bone.modelMatrix);
      mat4.multiply(this.scratch, this.scratch, this.inverseBindMatrices[j]);
      const at = j * 16;
      if (!changed) for (let k = 0; k < 16; k++) if (this.jointData[at + k] !== this.scratch[k]) { changed = true; break; }
      this.jointData.set(this.scratch, at);
    }
    if (!changed) return; // same pose: the texture already holds it
    this._deformationVersion++;
    const gl = this._gl;
    gl.bindTexture(gl.TEXTURE_2D, this._jointTexture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, this.jointData.length / 16, gl.RGBA, gl.FLOAT, this.jointData);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /**
   * Renders the skinned mesh, binding the joint texture to the shader.
   */
  override draw(): void {
    const shader = this.loaded ? this.readyShader() : null;
    if (!shader) return;
    const gl = this._gl;
    shader.use();
    gl.activeTexture(gl.TEXTURE0 + JOINT_TEXTURE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this._jointTexture);
    const location = shader.programState.uniform(ShaderUniformsEnum.U_JOINT_TEXTURE);
    gl.uniform1i(location, JOINT_TEXTURE_UNIT);
    gl.activeTexture(gl.TEXTURE0);
    super.draw();
    ShadowAtlasPass.disableSkinAttributes(gl, shader.shaderProgram!);
  }

  /**
   * Cleans up resources, specifically the joint texture, when the behaviour is destroyed.
   */
  override destroy(): void {
    super.destroy();
    if (this._jointTexture) this._gl.deleteTexture(this._jointTexture);
    this._jointTexture = null;
    this.loaded = false;
  }

  /**
   * Serializes the behaviour state into a JSON object.
   * @returns {JsonSerializedData} The serialized data.
   */
  override toJsonObject(): JsonSerializedData {
    const { mesh: _mesh, ...rest } = super.toJsonObject();
    return { ...rest, meshUri: this.meshUri, skinUri: this.skinUri, boneIds: [...this.boneIds] };
  }

  /**
   * Deserializes the behaviour state from a JSON object.
   * @param {JsonSerializedData} jsonObject The object containing serialized data.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.meshUri = jsonObject['meshUri'] ?? '';
    this.skinUri = jsonObject['skinUri'] ?? '';
    this.boneIds = [...(jsonObject['boneIds'] ?? [])];
  }
}