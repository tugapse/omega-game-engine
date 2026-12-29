import { CloudShadows } from '../../sky/cloud-shadow-map';
import { FOG_SKY_UNITS, FogSkies } from '../../sky/fog-sky';
import { vec3 } from 'gl-matrix';
import { SceneFog } from '../../core';
import { Camera } from '../../entities';
import { GLPrimitiveType, ShaderUniformsEnum } from '../../enums';
import { LitShader } from '../../shaders';
import { RendererBehaviour } from './renderer-behaviour';
import { SHADOW_ATLAS_UNIT } from '../../core/render/pass/shadow-atlas-pass';
import { Resources } from '../../core/resources/resources';
import { JsonSerializedData } from '../../interfaces/json-serialized-data';
import { Culling } from '../../core/render/culling';
import { ActiveProbes } from '../../reflections/active-probes';
import { ModelPartUri } from '../../core/model/model-part-uri';
import { defineInspector } from '../../core/inspector/inspector-spec';
import { Mesh, MeshData } from '../../core/mesh';

const middle = Culling.sphere();

/**
 * A renderer for mesh-based objects that supports normal maps, lighting, and shadow mapping.
 * This class extends the base RendererBehaviour to provide more advanced rendering features.
 * @extends RendererBehaviour
 */
export class MeshRendererBehaviour extends RendererBehaviour {
  /**
   * Creates an instance of MeshRendererBehaviour.
   * @param gl The WebGL2RenderingContext.
   * @returns A new MeshRendererBehaviour instance.
   */
  static override instanciate(
    gl: WebGL2RenderingContext,
  ): MeshRendererBehaviour {
    return new MeshRendererBehaviour(gl);
  }
  protected override _className = 'MeshRendererBehaviour';

  static readonly inspector = defineInspector<MeshRendererBehaviour>({
    namespace: 'renderer',
    fields: {
      receiveShadows: { header: 'Shadows and reflections', order: 1, label: 'Receives shadows' },
      meshUri: { header: 'Files', readOnly: true, label: 'Mesh', tooltip: 'The model file the mesh comes from' },
    },
  });

  /** Determines if this object should receive shadows from the scene. */
  public receiveShadows = true;

  /**
   * Where the mesh comes from, as a model part URI (`<model uri>#mesh/<n>`,
   * e.g. `asset://<id>#mesh/0`). When set, the vertices are read from the
   * model file and never saved in the scene; empty: the mesh is saved with it.
   */
  public meshUri = '';
  /** Promise tracking the loading state of a mesh loaded from a model file. */
  private _meshLoading: Promise<void> | null = null;

  /**
   * Gets the scene fog configuration from the parent scene.
   * @returns {SceneFog} The scene fog object.
   */
  public get fog() {
    return this.parent.scene['sceneFog'] as SceneFog;
  }

  /**
   * Creates an instance of MeshRendererBehaviour.
   * @param gl The WebGL2RenderingContext.
   */
  constructor(public override _gl: WebGL2RenderingContext) {
    super(_gl);
    this.drawPrimitiveType = GLPrimitiveType.TRIANGLES;
    this._serializationIgnoreKeys.push('_meshLoading');
  }

  /**
   * Determines if the mesh data should be serialized into the scene object.
   * @returns {boolean} True if the mesh is saved in the scene, false if it comes from a model file.
   */
  override get serializesMesh(): boolean {
    return !this.meshUri;
  }

  /**
   * Resolves when a mesh read from a model file is loaded (or failed to); at once otherwise.
   * @returns {Promise<void>} A promise that resolves when the mesh is loaded.
   */
  whenMeshLoaded(): Promise<void> {
    return this._meshLoading ?? Promise.resolve();
  }

  /**
   * Executes the drawing logic for the mesh.
   * @override
   */
  override draw(): void {
    // A mesh from a model file may still be loading.
    if (!this.mesh?.meshData || !this.shader?._shaderProgram) {
      return;
    }
    this.shader.use();

    if (this.shader instanceof LitShader) {
      this.shader.setInt('u_receiveShadows', this.receiveShadows ? 1 : 0);
      this.shader.setInt('u_shadowAtlasMap', SHADOW_ATLAS_UNIT);
      const clouds = CloudShadows.of(this.fog);
      this.shader.setVec4('u_cloudShadow', clouds?.place ?? [0, 0, 0, 0]);
      if (clouds) this.shader.setVec3('u_cloudShadowSun', clouds.sun);
      ActiveProbes.bind(this._gl, this.shader, ActiveProbes.any ? this.reflectionPoint() : null);
    }
    this.getWorldMatrixLocations();

    const viewMatrix = Camera.mainCamera.viewMatrix;
    this.shader.setMat4(ShaderUniformsEnum.U_VIEW_MATRIX, viewMatrix);

    this.shader.setInt(
      ShaderUniformsEnum.U_FOG_ENABLED,
      this.fog.enabled ? 1 : 0,
    );
    // Always, as every sampler of another kind needs its own unit.
    this.shader.setInt('u_fogSky', this.readsScene ? FOG_SKY_UNITS.sceneReaders : FOG_SKY_UNITS.common);
    if (this.fog.enabled) {
      const sky = FogSkies.of(this.fog);
      this.shader.setVec4('u_fogSun', sky ? [sky.sun[0], sky.sun[1], sky.sun[2], 1] : [0, 1, 0, 0]);
      if (sky) {
        this.shader.setVec3('u_fogAirTint', sky.tint);
        this.shader.setVec3('u_fogNight', sky.night);
      }
      this.shader.setVec3(
        ShaderUniformsEnum.U_FOG_COLOR,
        this.fog.color.toVec3(),
      );
      this.shader.setFloat(ShaderUniformsEnum.U_FOG_DENSITY, this.fog.density);
      this.shader.setFloat(
        ShaderUniformsEnum.U_FOG_DISTANCE,
        this.fog.distance,
      );
      this.shader.setInt(ShaderUniformsEnum.U_FOG_TYPE, this.fog.fogType);
      this.shader.setFloat(
        ShaderUniformsEnum.U_FOG_HEIGHT_FALLOFF,
        this.fog.heightFalloff,
      );
      this.shader.setFloat(
        ShaderUniformsEnum.U_FOG_BASE_HEIGHT,
        this.fog.baseHeight,
      );
    }

    this.setShaderVariables();
    super.draw();
  }

  /** The point whose reflection probe it uses: the middle of its mesh. */
  protected reflectionPoint(): vec3 {
    return this.worldBounds(middle) ? middle.center : this.transform.worldPosition;
  }

  /** Lit materials that reflect. */
  override get reflectsSky(): boolean {
    return this.shader instanceof LitShader && this.shader.material?.reflection > 0;
  }

  /**
   * Initializes the shader and sets up necessary buffers for the mesh.
   * @override
   */
  protected override initializeShader(): void {
    super.initializeShader();
    if (!this.shader) return;
    if (!this.mesh.meshData?.sharesBuffers) {
      this.shader.buffers.normal = this._gl.createBuffer();
      this.shader.buffers.tangent = this._gl.createBuffer();
      this.shader.buffers.bitangent = this._gl.createBuffer();
    }
    if (this.mesh.meshData) this.shader.initBuffers(this._gl, this.mesh.meshData, this.drawPrimitiveType);
    else if (this.meshUri) this._meshLoading = this.loadMesh().catch((error) => console.error(`MeshRenderer: cannot load ${this.meshUri}`, error));
  }

  /**
   * Draws a mesh of a model file from now on, saved as that reference (`<model>#mesh/<n>`).
   * An editor's mesh slot: it can be called before or after the renderer starts.
   * @param uri The mesh, as `ModelPartUri.of(model, 'mesh', index)`.
   * @returns A promise that resolves when the mesh is loaded (and its buffers filled).
   * @throws {Error} If the uri is not a mesh of a model, or the model has no such mesh.
   */
  async useMeshUri(uri: string): Promise<void> {
    this.meshUri = uri;
    this.mesh ??= new Mesh();
    this._meshLoading = this.loadMesh();
    await this._meshLoading;
  }

  /**
   * Draws a mesh of its own from now on, saved with it, in place of a model file's.
   * @param meshData The mesh.
   */
  useMeshData(meshData: MeshData): void {
    this.meshUri = '';
    // Another object: one read from a model file may be shared.
    this.mesh = new Mesh();
    this.mesh.meshData = meshData;
    if (this.shader && this._initialized) this.shader.initBuffers(this._gl, meshData, this.drawPrimitiveType);
  }

  /**
   * Reads the mesh named by meshUri from its model file asynchronously.
   * @returns {Promise<void>} A promise that resolves when the mesh data is loaded and buffers are initialized.
   * @throws {Error} If the meshUri format is incorrect or the model/mesh cannot be found.
   */
  private async loadMesh(): Promise<void> {
    const part = ModelPartUri.parse(this.meshUri);
    if (!part || part.kind !== 'mesh') throw new Error(`meshUri "${this.meshUri}" is not <model>#mesh/<n>`);
    const model = await Resources.for(this._gl).getModel(part.modelUri);
    const meshData = model.meshes[part.index];
    if (!meshData) throw new Error(`${this.meshUri}: the model has no mesh ${part.index}`);
    this.mesh.meshData = meshData;
    // Before it starts, initialising fills the buffers.
    if (this.shader && this._initialized) this.shader.initBuffers(this._gl, meshData, this.drawPrimitiveType);
  }

  /**
   * Converts the object to a JSON representation, including the meshUri if present.
   * @returns {JsonSerializedData} The serialized data structure.
   */
  override toJsonObject(): JsonSerializedData {
    const json = super.toJsonObject();
    return this.meshUri ? { ...json, meshUri: this.meshUri } : json;
  }

  /**
   * Populates the object from a JSON representation.
   * @param jsonObject The data structure to load from.
   * @override
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.meshUri = jsonObject['meshUri'] ?? '';
  }

  /**
   * Retrieves and caches the uniform locations for the world matrix and its inverse transpose.
   * This is typically used by non-Lit shaders.
   */
  protected getWorldMatrixLocations(): void {
    if (!this.shader?._shaderProgram) return;
    const state = this.shader.programState;
    this._worldMatrixUniformLocation = state.uniform(ShaderUniformsEnum.U_WORLD_MATRIX);
    this._worldInverseTransposeMatrixUniformLocation = state.uniform(ShaderUniformsEnum.U_WORLD_INVERSE_TRANSPOSE_MATRIX);
  }
}
