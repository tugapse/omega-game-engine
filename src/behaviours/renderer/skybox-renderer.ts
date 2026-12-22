import { NumberRange } from '../../core/range';
import { JsonSerializedData } from '../../interfaces/json-serialized-data';
import { Resources } from '../../core/resources/resources';
import { mat4, vec3 } from "gl-matrix";
import { Camera, DirectionalLight } from "../../entities";
import { RenderLayer, ShaderUniformsEnum } from "../../enums";
import { SkyboxMaterial } from "../../materials";
import { CubePrimitive } from "../../primitives";
import { SkyboxShader } from "../../shaders";
import { SkySettings } from "../../sky/sky-settings";
import { CloudShadow } from "../../sky/cloud-shadow-map";
import { FogSky } from "../../sky/fog-sky";
import { MeshRendererBehaviour } from "./mesh-renderer-behaviour";


/**
 * A specialized renderer for drawing a skybox.
 * This class extends `MeshRendererBehaviour` and is responsible for rendering a large cube with a cubemap texture, creating the illusion of a sky and distant background.
 * @augments {MeshRendererBehaviour}
 */
export class SkyboxRenderer extends MeshRendererBehaviour {
  /** The sky lights the scene with its own colours: the sky's from above, the horizon's from the sides, the ground's from below. An ambient light adds to it. */
  public lightsScene = false;

  /** Strength of that light. */
  public lightIntensity = new NumberRange(1, 0, 4, 0.05);

  /**
   * Creates a new instance of the SkyboxRenderer.
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @override
   * @returns {SkyboxRenderer}
   */
  static override instanciate(gl: WebGL2RenderingContext): SkyboxRenderer {
    return new SkyboxRenderer(gl);
  }

  /**
   * Creates an instance of SkyboxRenderer.
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   */
  constructor(gl:WebGL2RenderingContext){
    super(gl);
    this._className = "SkyboxRenderer";
    this.createDefaultSkybox();
  }

  /**
   * Creates the default skybox geometry, material, and shader setup.
   * @protected
   * @returns {Promise<void>}
   */
  protected async createDefaultSkybox(): Promise<void> {
    this.mesh.meshData = new CubePrimitive();
    const material = new SkyboxMaterial();
    this.shader = new SkyboxShader(this._gl, material);
    this.renderLayer = RenderLayer.SKYBOX;
    material.mainTex = await Resources.for(this._gl).getWhiteCubemap();
  }

  /**
   * Initializes the skybox renderer.
   * This method sets the initial transform of the skybox to be large enough to encompass the entire scene.
   * @override
   * @returns {boolean} - True if initialization is successful, otherwise false.
   */
  override initialize(): boolean {
    if(this.transform){
      this.transform.setLocalPosition(0, 0, 0);
      this.transform.setLocalScale(1000, 1000, 1000);
    }
    return super.initialize()
  }

  /**
   * Gets the material associated with the skybox shader.
   * @returns {SkyboxMaterial | undefined}
   */
  public get material():SkyboxMaterial {
    return this.shader?.material as SkyboxMaterial;
  }

  /**
   * Sets the specific WebGL settings for rendering the skybox.
   * This method ensures that the skybox is rendered correctly by culling the front faces and using the LEQUAL depth function.
   * @protected
   * @override
   */
  protected override setGlSettings(): void {
    this._gl.cullFace(this._gl.FRONT);
    this._gl.depthFunc(this._gl.LEQUAL);
  }


  /**
   * Sets the camera matrices for the skybox, ensuring the skybox remains centered on the camera.
   * This is achieved by using a view matrix that has had its translation component removed.
   * @override
   */
  override setCameraMatrices(): void {
    if (!this.shader?._shaderProgram) {
      return;
    }

    const camera = Camera.mainCamera;

    // Create a view matrix without translation to keep the skybox centered
    const viewMatrixNoTranslation = mat4.clone(camera.viewMatrix);
    viewMatrixNoTranslation[12] = 0;
    viewMatrixNoTranslation[13] = 0;
    viewMatrixNoTranslation[14] = 0;

    const mvpMatrix = mat4.create();
    this.transform.updateMatrices();
    mat4.multiply(mvpMatrix, camera.projectionMatrix, viewMatrixNoTranslation);
    mat4.multiply(mvpMatrix, mvpMatrix, this.parent.transform.modelMatrix);
    this.shader.setMat4(ShaderUniformsEnum.U_MVP_MATRIX, mvpMatrix);
  }

  /**
   * Draws the skybox.
   * @override
   */
  override draw(): void {
    if (!this.shader?._shaderProgram) {
      return;
    }
    this.setGlSettings();
    this.setCameraMatrices();
    this.setShaderVariables();
    super.draw();
    this.shader?.release();
  }

  /**
   * Sets all shader variables required for rendering the skybox.
   * This method sets the GL settings, camera matrices, and loads the shader data.
   * @override
   */
  override setShaderVariables(): void {
    if (!this.shader?._shaderProgram) {
      return;
    }

    if (this.shader instanceof SkyboxShader) {
      this.shader.time = this._time;
      this.followLight(this.shader);
    }
    super.setShaderVariables();
    this.setGlSettings();
    this.setCameraMatrices();
  }

  /** Gets the material associated with the skybox shader.
   * @returns {SkyboxMaterial | undefined}
   */
  public get material():SkyboxMaterial {
    return this.shader?.material as SkyboxMaterial;
  }

  /** Gets the sky ready for the scene's fog to take its colour from (`FogSkies`). Null when it has no atmosphere. */
  public bindFogSky(): FogSky | null {
    if (!(this.shader instanceof SkyboxShader)) return null;
    this.shader.time = this._time;
    this.followLight(this.shader);
    return this.shader.bindFogSky();
  }

  /** Draws the shadow of the clouds around a place, after `bindFogSky`. Null when there is none. */
  public drawCloudShadow(eye: vec3): CloudShadow | null {
    return this.shader instanceof SkyboxShader ? this.shader.drawCloudShadow(eye) : null;
  }

  /** Draws a bit of the clouds that have a volume, after `bindFogSky`. `frame` is another number each frame. */
  public drawCloudVolume(eye: vec3, frame: number): void {
    if (this.shader instanceof SkyboxShader) this.shader.drawCloudVolume(eye, frame);
  }

  /** An atmosphere with no SunBehaviour has its sun where the scene's directional light comes from. */
  private followLight(shader: SkyboxShader): void {
    if (!this.material?.atmosphere || shader.followsSunBehaviour) return;
    const light = this.parent?.scene?.lights.find((l) => l instanceof DirectionalLight && l.active) as DirectionalLight | undefined;
    if (!light) return;
    shader.sun.useSun = true;
    shader.placeSun(vec3.normalize(vec3.create(), vec3.negate(vec3.create(), light.direction)));
  }

  /**
   * Serializes the SkyboxRenderer state to a JSON object.
   * @returns {JsonSerializedData} The serialized data.
   */
  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), lightsScene: this.lightsScene, lightIntensity: this.lightIntensity.value, ...(this.shader instanceof SkyboxShader ? { sky: SkySettings.toJson(this.shader) } : {}) };
  }

  /**
   * Deserializes the SkyboxRenderer state from a JSON object.
   * @param {JsonSerializedData} jsonObject - The object containing serialized data.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.lightsScene = !!jsonObject['lightsScene'];
    if (this.shader instanceof SkyboxShader) SkySettings.read(this.shader, jsonObject['sky']);
    this.lightIntensity.value = jsonObject['lightIntensity'] ?? this.lightIntensity.value;
    // A sky saved with no picture is drawn by its colours alone, over white.
    const { material } = this;
    if (!jsonObject['shader']?.material?.mainTex)
      void Resources.for(this._gl).getWhiteCubemap().then((white) => (material.mainTex ??= white));
  }
}