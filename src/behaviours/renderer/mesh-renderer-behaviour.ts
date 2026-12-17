import { SceneFog } from '../../core';
import { Camera } from '../../entities';
import { GLPrimitiveType, ShaderUniformsEnum } from '../../enums';
import { LitMaterial } from '../../materials';
import { LitShader } from '../../shaders';
import { RendererBehaviour } from './renderer-behaviour';
import { SHADOW_ATLAS_UNIT } from '../../core/render/pass/shadow-atlas-pass';
import { Resources } from '../../core/resources/resources';
import { JsonSerializedData } from '../../interfaces/json-serialized-data';
import { ModelPartUri } from '../../core/model/model-part-uri';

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

  // --- PER-OBJECT PERMANENT BUFFERS TO ELIMINATE GC CHURN ---

  /** Location for the normal map uniform in the shader. */
  protected _normalMapUniformLocation: WebGLUniformLocation | null = null;
  /** Location for the specular map uniform in the shader. */
  protected _specularMapUniformLocation: WebGLUniformLocation | null = null;
  /** Location for the roughness map uniform in the shader. */
  protected _roughnessMapUniformLocation: WebGLUniformLocation | null = null;
  /** Location for the ambient occlusion map uniform in the shader. */
  protected _aoMapUniformLocation: WebGLUniformLocation | null = null;
  /** Location for the emissive map uniform in the shader. */
  protected _emissiveMapUniformLocation: WebGLUniformLocation | null = null;

  /** Location for the tangent attribute in the shader. */
  protected _tangentAttributeLocation: GLint = -1;
  /** Location for the bitangent attribute in the shader. */
  protected _bitangentAttributeLocation: GLint = -1;

  /** Cache for our generated 1x1 fallback textures. */
  private _defaultTextures: { [key: string]: WebGLTexture } = {};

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
      // The shadow atlas and its views are bound by the render pipeline.
      this.shader.setInt('u_receiveShadows', this.receiveShadows ? 1 : 0);
      this.shader.setInt('u_shadowAtlasMap', SHADOW_ATLAS_UNIT);
      this.setShaderVariables();
    } else {
      // Other shaders (unlit, custom) still need the model matrix: without it
      // u_worldMatrix stays zero and the mesh collapses to a point.
      this.getWorldMatrixLocations();
    }

    const viewMatrix = Camera.mainCamera.viewMatrix;
    this.shader.setMat4(ShaderUniformsEnum.U_VIEW_MATRIX, viewMatrix);

    this.shader.setInt(
      ShaderUniformsEnum.U_FOG_ENABLED,
      this.fog.enabled ? 1 : 0,
    );
    if (this.fog.enabled) {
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

    super.setShaderVariables();
    super.draw();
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
    if (this.mesh.meshData) this.shader.initBuffers(this._gl, this.mesh.meshData);
    else if (this.meshUri) this._meshLoading = this.loadMesh().catch((error) => console.error(`MeshRenderer: cannot load ${this.meshUri}`, error));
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
    if (this.shader) this.shader.initBuffers(this._gl, meshData);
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
   * Sets up the necessary uniform and attribute locations for texture maps and matrices.
   * @override
   */
  protected override setShaderVariables(): void {
    this.setNormalMapsInformation();
  }

  /**
   * Retrieves and caches the uniform locations for the world matrix and its inverse transpose.
   * This is typically used by non-Lit shaders.
   */
  protected getWorldMatrixLocations(): void {
    if (!this.shader?._shaderProgram) return;
    this._worldMatrixUniformLocation = this._gl.getUniformLocation(this.shader._shaderProgram, ShaderUniformsEnum.U_WORLD_MATRIX);
    this._worldInverseTransposeMatrixUniformLocation = this._gl.getUniformLocation(this.shader._shaderProgram, ShaderUniformsEnum.U_WORLD_INVERSE_TRANSPOSE_MATRIX);
  }

  /**
   * Retrieves and caches the uniform locations for all texture maps and vertex attributes.
   * @override
   */
  protected getNormalMapLocations(): void {
    if (this.shader?._shaderProgram) {
      this._normalMapUniformLocation = this._gl.getUniformLocation(
        this.shader._shaderProgram,
        ShaderUniformsEnum.U_NORMAL_TEX,
      );
      this._specularMapUniformLocation = this._gl.getUniformLocation(
        this.shader._shaderProgram,
        'u_specularMap',
      );
      this._roughnessMapUniformLocation = this._gl.getUniformLocation(
        this.shader._shaderProgram,
        'u_roughnessMap',
      );
      this._aoMapUniformLocation = this._gl.getUniformLocation(
        this.shader._shaderProgram,
        'u_aoMap',
      );
      this._emissiveMapUniformLocation = this._gl.getUniformLocation(
        this.shader._shaderProgram,
        'u_emissiveMap',
      );

      this.getWorldMatrixLocations();
      this._tangentAttributeLocation = this._gl.getAttribLocation(
        this.shader._shaderProgram,
        ShaderUniformsEnum.A_TANGENT,
      );
      this._bitangentAttributeLocation = this._gl.getAttribLocation(
        this.shader._shaderProgram,
        ShaderUniformsEnum.A_BITANGENT,
      );
    }
  }

  /**
   * Generates and caches the exact mathematical 1x1 pixels needed for missing maps.
   * @param type The type of fallback texture ('white', 'black', or 'normal').
   * @returns {WebGLTexture} The cached or newly created 1x1 fallback texture.
   */
  protected getDefaultTexture(
    type: 'white' | 'black' | 'normal',
  ): WebGLTexture {
    if (this._defaultTextures[type]) return this._defaultTextures[type];

    const tex = this._gl.createTexture()!;
    this._gl.bindTexture(this._gl.TEXTURE_2D, tex);

    let pixel: Uint8Array;
    if (type === 'white') pixel = new Uint8Array([255, 255, 255, 255]);
    else if (type === 'black') pixel = new Uint8Array([0, 0, 0, 255]);
    else pixel = new Uint8Array([128, 128, 255, 255]); // Flat Normal Blue

    this._gl.texImage2D(
      this._gl.TEXTURE_2D,
      0,
      this._gl.RGBA,
      1,
      1,
      0,
      this._gl.RGBA,
      this._gl.UNSIGNED_BYTE,
      pixel,
    );

    // Essential filtering so 1x1 textures work correctly without mipmaps
    this._gl.texParameteri(
      this._gl.TEXTURE_2D,
      this._gl.TEXTURE_MIN_FILTER,
      this._gl.NEAREST,
    );
    this._gl.texParameteri(
      this._gl.TEXTURE_2D,
      this._gl.TEXTURE_MAG_FILTER,
      this._gl.NEAREST,
    );

    this._defaultTextures[type] = tex;
    return tex;
  }

  /**
   * Binds a texture map to a specific texture unit, using a fallback if the map data is missing.
   * @param mapData The material map data (which may contain glTexture).
   * @param location The uniform location to set the texture unit index.
   * @param unit The texture unit index to bind to.
   * @param fallbackType The type of fallback texture to use if mapData is null/missing.
   */
  protected bindMap(
    mapData: any,
    location: WebGLUniformLocation | null,
    unit: number,
    fallbackType: 'white' | 'black' | 'normal',
  ) {
    if (!location) return;

    let glTex;
    if (mapData && mapData.glTexture) {
      glTex = mapData.glTexture;
    } else {
      glTex = this.getDefaultTexture(fallbackType);
    }

    this._gl.activeTexture(this._gl.TEXTURE0 + unit);
    this._gl.bindTexture(this._gl.TEXTURE_2D, glTex);
    this._gl.uniform1i(location, unit);
  }

  /**
   * Sets up the texture map uniforms for the shader, binding actual textures or generated fallbacks.
   * @override
   */
  protected setNormalMapsInformation(): void {
    if (!this.shader) return;
    this.getNormalMapLocations();

    const material = this.shader.material as LitMaterial;

    // Explicitly define the correct fallback color for each map type
    this.bindMap(
      material.normalTex,
      this._normalMapUniformLocation,
      1,
      'normal',
    );
    this.bindMap(
      material.specularTex,
      this._specularMapUniformLocation,
      3,
      'white',
    );
    this.bindMap(
      material.roughnessTex,
      this._roughnessMapUniformLocation,
      4,
      'white',
    );
    this.bindMap(material.aoTex, this._aoMapUniformLocation, 5, 'white');
    this.bindMap(
      material.emissiveTex,
      this._emissiveMapUniformLocation,
      6,
      'black',
    );
  }
}