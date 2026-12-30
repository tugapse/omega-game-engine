import { mat3, mat4, vec3 } from "gl-matrix";
import { CanvasViewport } from "../../core/canvas-viewport";
import { Mesh } from "../../core/mesh";
import { SavedNames } from "../../core/saved-names";
import { ObjectInstanciator } from "../../core/object-instanciator";
import { Camera } from "../../entities";
import { FaceWinding, RenderLayer } from "../../enums";
import { GLPrimitiveType } from "../../enums/gl-primitive-type.enum";
import { BlendingDestinationFactor, BlendingSourceFactor } from "../../enums/gl/blend.enum";
import { CullFace } from "../../enums/gl/cull-face.enum";
import { DepthFunction } from "../../enums/gl/depth-function.enum";
import { ShaderUniformsEnum } from "../../enums/shader-uniforms.enum";
import { BlendingMode } from "../../interfaces/blend-mode";
import { JsonSerializedData } from "../../interfaces/json-serialized-data";
import { ColorMaterial as Material } from "../../materials";
import { Shader } from "../../shaders/shader";
import { ShaderVariant } from "../../shaders/shader-variant";
import { Resources } from "../../core/resources/resources";
import type { ResourceHandle } from "../../core/resources/resource-cache";
import { MaterialAssets } from "../../materials/material-assets";
import { GpuMesh } from "../../core/render/gpu-mesh";
import { Primitives } from "../../core/render/primitives";
import { Sphere, Culling } from "../../core/render/culling";
import type { InstanceSource } from "../../core/render/instancing";
import { DrawableBehaviour } from "./drawable-behaviour";
import { defineInspector } from "../../core/inspector/inspector-spec";

// Reused by every draw.
const inverseTranspose = mat4.create();
const modelViewProjection = mat4.create();
const normalMatrix = mat3.create();

const CUT = ShaderVariant.of('ALPHA_CUT');

/**
 * The base class for all renderer behaviours, responsible for drawing meshes to the canvas.
 * This class handles the core rendering logic, including setting up WebGL states, managing shaders, and drawing meshes.
 * @augments {DrawableBehaviour}
 */
export class RendererBehaviour extends DrawableBehaviour {
  /**
   * A static factory method to create an instance of the `RendererBehaviour`.
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @returns {RendererBehaviour} A new instance of `RendererBehaviour`.
   */
  static override instanciate(gl: WebGL2RenderingContext) {
    return new RendererBehaviour(gl);
  }

  protected override _className = "RendererBehaviour"

  /** How the editor's generic inspector shows a renderer (subclasses without an inspector of their own). */
  static readonly inspector = defineInspector<RendererBehaviour, 'materialHandle'>({
    namespace: 'renderer',
    fields: {
      drawPrimitiveType: { hidden: true },
      mesh: { hidden: true },
      blendMode: { hidden: true },
      materialHandle: { hidden: true },
      castShadows: { header: 'Shadows and reflections', order: 0, label: 'Casts shadows' },
      renderLayer: { header: 'Drawing', order: 0, enum: RenderLayer, label: 'Order', tooltip: 'When it is drawn: transparent objects after the opaque ones' },
      enableBlend: { header: 'Drawing', order: 1, label: 'Blending', tooltip: 'Mixes its colour with what is behind it, by its opacity' },
      enableCullFace: { header: 'Drawing', order: 2, label: 'Hide faces', tooltip: 'Skips the faces turned away, as a closed mesh never shows them' },
      cullFace: { header: 'Drawing', order: 3, enum: CullFace, label: 'Hidden faces' },
      faceWinding: { header: 'Drawing', order: 4, enum: FaceWinding, label: 'Front faces', tooltip: 'Which order of its corners makes a face the front one' },
      enableDepthTest: { header: 'Drawing', order: 5, label: 'Hidden by what is in front' },
      depthMode: { header: 'Drawing', order: 6, enum: DepthFunction, label: 'Drawn when its depth is' },
      writeToDepthBuffer: { header: 'Drawing', order: 7, label: 'Hides what is behind' },
      writeColor: { header: 'Drawing', order: 8, label: 'Shows its colour', tooltip: 'Off, it is not seen but still hides what is behind it' },
      depthOffsetFactor: { header: 'Drawing', order: 9, label: 'Depth offset by slope', tooltip: 'Pushes its faces back (or forward, below 0), more the more they are seen from the side. Keeps faces in the same place from flickering' },
      depthOffsetUnits: { header: 'Drawing', order: 10, label: 'Depth offset', tooltip: 'Pushes its faces back (or forward, below 0) by the same small step everywhere' },
      sortOrder: { header: 'Drawing', order: 11, label: 'Order among transparent ones', tooltip: 'Lower is drawn first; the same number, the farthest first. Opaque objects do not use it' },
    },
  });

  /**
   * The WebGL primitive type used for drawing the mesh.
   * @type {GLPrimitiveType}
   */
  public drawPrimitiveType: GLPrimitiveType = GLPrimitiveType.LINES;
  /**
   * The mesh data to be rendered.
   * @type {Mesh}
   */
  public mesh!: Mesh;
  /** Its mesh on the GPU, which goes with the renderer. */
  public gpuMesh: GpuMesh;
  /**
   * The shader program used for rendering.
   * @type {Shader | undefined}
   */
  public shader?: Shader;
  /**
   * The elapsed time since the renderer was initialized.
   * @protected
   * @type {number}
   */
  protected _time = 0;

  /**
   * The uniform location for the world matrix.
   * @protected
   * @type {WebGLUniformLocation | null}
   */
  protected _worldMatrixUniformLocation: WebGLUniformLocation | null = null;
  /**
   * The uniform location for the world inverse transpose matrix.
   * @protected
   * @type {WebGLUniformLocation | null}
   */
  protected _worldInverseTransposeMatrixUniformLocation: WebGLUniformLocation | null = null;

  /**
   * Determines if face culling is enabled.
   * @type {boolean}
   */
  public enableCullFace = true;
  /**
   * Determines if depth testing is enabled.
   * @type {boolean}
   */
  public enableDepthTest = true;
  /**
   * Determines if blending is enabled.
   * @type {boolean}
   */
  public enableBlend = true;
  /**
   * Determines if writing to the depth buffer is enabled.
   * @type {boolean}
   */
  public writeToDepthBuffer = true;

  /** Whether it draws its colour. Without it only its depth is written: it hides what is behind, unseen. */
  public writeColor = true;
  /**
   * How far its faces are pushed back in depth by their slope (`polygonOffset`'s factor), closer below 0.
   * For triangles only.
   */
  public depthOffsetFactor = 0;
  /** How far its faces are pushed back in depth, in the smallest steps the depth buffer has (`polygonOffset`'s units). */
  public depthOffsetUnits = 0;
  /** Where it is drawn among the transparent renderers: lower first. 2D renderers and particles have a sorting layer instead. */
  public sortOrder = 0;

  /**
   * The face culling mode.
   * @type {CullFace}
   */
  public cullFace: CullFace = CullFace.BACK;
  /**
   * The depth testing mode.
   * @type {DepthFunction}
   */
  public depthMode: DepthFunction = DepthFunction.Less;
  /**
   * The face winding order.
   * @type {FaceWinding}
   */
  public faceWinding: FaceWinding = FaceWinding.CounterClockwise;
  /**
   * The blending mode.
   * @type {BlendingMode}
   */
  public blendMode: BlendingMode = {
    sourcefactor: BlendingSourceFactor.SRC_ALPHA,
    destfactor: BlendingDestinationFactor.ONE_MINUS_SRC_ALPHA
  };
  /**
   * The render layer.
   * @type {RenderLayer}
   */
  public override renderLayer: RenderLayer = RenderLayer.OPAQUE;

  public castShadows = true;

  /**
   * Creates an instance of RendererBehaviour.
   * @param {WebGL2RenderingContext} _gl - The WebGL2 rendering context.
   */
  constructor(public override _gl: WebGL2RenderingContext) {
    super(_gl);
    this.mesh = new Mesh();
    this.gpuMesh = new GpuMesh(_gl);
    this._serializationIgnoreKeys.push('gpuMesh', 'drawnVariant');
  }

  /**
   * Initializes the renderer, including its WebGL settings and shader.
   * @override
   * @returns {boolean} True if initialization is successful, otherwise false.
   */
  override initialize(): boolean {
    if (this._initialized || !this._gl) return false;
    this.setGlSettings();
    this.initializeShader();
    return super.initialize();
  }

  /**
   * Sets the default WebGL state for rendering.
   * @protected
   * @returns {void}
   */
  protected setGlSettings(): void {
    if (!this._gl) return;

    if (this.enableDepthTest) {
      this._gl.enable(this._gl.DEPTH_TEST);
      this._gl.depthFunc(this.depthMode);
    }
    else this._gl.disable(this._gl.DEPTH_TEST);

    if (this.enableBlend) {
      this._gl.enable(this._gl.BLEND);
      // What is drawn on stays as solid as it was: the page must not show through the canvas.
      this._gl.blendFuncSeparate(this.blendMode.sourcefactor, this.blendMode.destfactor, this._gl.ONE, this._gl.ONE_MINUS_SRC_ALPHA);
    } else this._gl.disable(this._gl.BLEND);

    if (this.enableCullFace) {
      this._gl.enable(this._gl.CULL_FACE);
      this._gl.cullFace(this.cullFace);
    } else this._gl.disable(this._gl.CULL_FACE);

    this._gl.depthMask(this.writeToDepthBuffer);
    this._gl.frontFace(this.faceWinding);
  }

  /**
   * Initializes the shader and creates the necessary WebGL buffers.
   * @protected
   * @returns {void}
   */
  /**
   * Draws with another shader from now on, set up for this renderer's mesh.
   * The shader before is left as it is, so it can be put back (an editor's undo).
   * @param shader The shader.
   */
  public useShader(shader: Shader): void {
    this.shader = shader;
    // A material file is held only while a shader draws it.
    if (this.materialHandle && shader.material !== this.materialHandle.value) {
      this.materialHandle.release();
      this.materialHandle = null;
    }
    if (this._initialized) this.initializeShader();
  }

  /** The material file this renderer draws with, while it does. */
  private materialHandle: ResourceHandle<Material> | null = null;

  /**
   * Draws with a material file (`.mat`), the one material every renderer naming
   * it shares: a change to it shows on all of them.
   * @param uri The file.
   * @param settings A saved shader whose settings (sources, defines…) the new one takes, when of the same class.
   * @returns The shader that draws it.
   */
  public async useMaterialAsset(uri: string, settings?: JsonSerializedData): Promise<Shader> {
    const handle = await Resources.for(this._gl).materials.acquire(uri);
    try {
      const shader = await MaterialAssets.shaderFor(this._gl, handle.value, settings);
      this.useShader(shader);
      this.materialHandle?.release();
      this.materialHandle = handle;
      return shader;
    } catch (error) {
      handle.release();
      throw error;
    }
  }

  /** The material file this renderer draws with, or ''. */
  public get materialAssetUri(): string {
    return this.materialHandle ? this.shader?.material?.assetUri ?? '' : '';
  }

  override destroy(): void {
    super.destroy();
    this.materialHandle?.release();
    this.materialHandle = null;
    this.gpuMesh.destroy();
  }

  protected initializeShader(): void {
    void this.shader?.initialize(this.variant);
  }

  /**
   * Sets the camera matrices (projection, view, and model-view-projection) in the shader.
   * @protected
   * @returns {void}
   */
  protected setCameraMatrices(): void {
    if (!this.shader) return;
    this.parent.transform.updateMatrices();
    if (!this.shader.programState.uniform(ShaderUniformsEnum.U_MVP_MATRIX)) return;
    const camera = Camera.mainCamera;
    mat4.multiply(modelViewProjection, camera.projectionMatrix, camera.viewMatrix);
    mat4.multiply(modelViewProjection, modelViewProjection, this.drawMatrix);
    this.shader.setMat4(ShaderUniformsEnum.U_MVP_MATRIX, modelViewProjection);
  }

  /**
   * Sets the world and world inverse transpose matrices in the shader for lighting calculations.
   * @protected
   * @returns {void}
   */
  protected setModelWorldMatrices(): void {
    if (!this.shader) return;
    // Only what the shader has: the editor's gizmos draw without an entity.
    if (!this._worldMatrixUniformLocation && !this._worldInverseTransposeMatrixUniformLocation) return;
    const world = this.drawMatrix;
    if (this._worldMatrixUniformLocation) this.shader.setMat4(ShaderUniformsEnum.U_WORLD_MATRIX, world);
    if (this._worldInverseTransposeMatrixUniformLocation) {
      mat4.invert(inverseTranspose, world);
      mat4.transpose(inverseTranspose, inverseTranspose);
      this.shader.setMat3(ShaderUniformsEnum.U_WORLD_INVERSE_TRANSPOSE_MATRIX, mat3.fromMat4(normalMatrix, inverseTranspose));
    }
  }

  /**
   * Sets all common shader uniforms, including matrices, time, and screen resolution.
   * @protected
   * @returns {void}
   */
  protected setShaderVariables(): void {
    this.setGlSettings();
    this.setCameraMatrices();
    this.setModelWorldMatrices();
    if (this.shader) {
      this.shader.setFloat(ShaderUniformsEnum.U_TIME, this._time);
      this.shader.setVec2(ShaderUniformsEnum.U_SCREEN_RESOLUTION, [CanvasViewport.rendererWidth, CanvasViewport.rendererHeight]);
      this.shader.loadDataIntoShader();
      this.shader.describeMesh(this.drawnMesh.buffers);
      if (this.alphaThreshold > 0) this.shader.setFloat('u_alphaCutoff', this.alphaThreshold);
    }
  }

  /**
   * Serializes the renderer's state to a JSON object.
   * This is used for saving the scene or entity state.
   * @override
   * @returns {JsonSerializedData} The JSON object representation of the renderer.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      shader: this.serializesShader ? this.shader?.toJsonObject() : undefined,
      // Meshes from model files are not saved (and may still be loading).
      mesh: this.serializesMesh && this.mesh?.meshData ? this.mesh.toJsonObject() : undefined,
      ...RendererBehaviour.drawSettingsOf(this),
    };
  }

  /** The keys of the draw settings saved with a renderer. */
  static readonly DRAW_SETTINGS = [
    'drawPrimitiveType',
    'renderLayer',
    'castShadows',
    'inReflections',
    'enableBlend',
    'blendMode',
    'enableCullFace',
    'cullFace',
    'faceWinding',
    'enableDepthTest',
    'depthMode',
    'writeToDepthBuffer',
    'writeColor',
    'depthOffsetFactor',
    'depthOffsetUnits',
    'sortOrder',
  ] as const;

  /** How a renderer draws: its layer, shadows, blending, culling and depth settings. */
  static drawSettingsOf(renderer: RendererBehaviour): JsonSerializedData {
    const json: JsonSerializedData = {};
    for (const key of RendererBehaviour.DRAW_SETTINGS) {
      const value = renderer[key];
      json[key] = typeof value === 'object' && value ? { ...value } : value;
    }
    return json;
  }

  /** Restores the draw settings saved in `jsonObject`; a setting missing from older files keeps the renderer's own default. */
  protected readDrawSettings(jsonObject: JsonSerializedData): void {
    const self = this as Record<string, any>, saved = SavedNames.update(jsonObject);
    for (const key of RendererBehaviour.DRAW_SETTINGS) {
      const value = saved[key];
      if (value === undefined || value === null) continue;
      self[key] = typeof value === 'object' ? { ...value } : value;
    }
  }

  /**
   * Deserializes the renderer's state from a JSON object.
   * This is used for loading a scene or entity state.
   * @override
   * @param {JsonSerializedData} jsonObject - The JSON object to deserialize from.
   * @returns {void}
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    if (this.serializesShader) this.readShader(jsonObject);
    if (jsonObject["mesh"]) this.mesh.fromJson(jsonObject["mesh"]);
    this.readDrawSettings(jsonObject);
  }

  /** Makes the shader and the material saved in `jsonObject`. */
  private readShader(jsonObject: JsonSerializedData): void {
    const materialData = jsonObject["shader"]["material"];
    const material = ObjectInstanciator.instanciateObjectFromJsonData<Material>(materialData.className);
    material!.fromJson(materialData);
    this.shader = ObjectInstanciator.instanciateObjectFromJsonData(jsonObject["shader"].className, [this._gl, material]);
    this.shader?.fromJson(jsonObject["shader"]);
    // Drawn with the copy the scene keeps until the shared file is loaded.
    if (material?.assetUri && this._gl) {
      const uri = material.assetUri;
      this.useMaterialAsset(uri, jsonObject["shader"]).catch((error) =>
        console.warn(`Material ${uri} could not be loaded; the scene's copy is drawn.`, error));
    }
  }

  /**
   * Puts its shader in use with its uniforms and settings, to draw something
   * else as it draws (`DrawTools`).
   * @returns The shader, or null while there is none ready.
   */
  public beginDraw(): Shader | null {
    const shader = this.readyShader();
    if (!shader) return null;
    shader.use();
    this.setShaderVariables();
    return shader;
  }

  /**
   * Draws the mesh to the canvas.
   * @override
   * @returns {void}
   */
  override draw(): void {
    const mesh = this.drawnMesh, shader = this.readyShader();
    if (!shader || !mesh.ready) return;
    shader.use();
    mesh.bind(shader.shaderProgram!, this.instancing);
    this.beginDrawState();
    this.issueDraw();
    this.endDrawState();
    mesh.unbind();
    shader.release();
  }

  /** The mesh a draw binds: its own, unless it draws something else beside it. */
  protected get drawnMesh(): GpuMesh {
    return this.gpuMesh;
  }

  /** Sets what few renderers change, for its own draw only: the passes and the clears after it expect the usual. */
  private beginDrawState(): void {
    const gl = this._gl;
    if (!this.writeColor) gl.colorMask(false, false, false, false);
    if (!this.depthOffsetFactor && !this.depthOffsetUnits) return;
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(this.depthOffsetFactor, this.depthOffsetUnits);
  }

  /** Puts back what `beginDrawState` set. */
  private endDrawState(): void {
    const gl = this._gl;
    if (!this.writeColor) gl.colorMask(true, true, true, true);
    if (this.depthOffsetFactor || this.depthOffsetUnits) gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  /** The draw call itself, with the shader in use and its buffers bound (instanced renderers draw many). */
  protected issueDraw(): void {
    this._gl.drawElements(this.drawPrimitiveType, this.indexCount, this.drawnMesh.indexType, 0);
  }


  /** Its `sortOrder`; 2D renderers give their sorting layer and order. */
  public override get drawOrder(): number {
    return this.sortOrder;
  }

  public override get trianglesDrawn(): number {
    return Primitives.count(this.drawPrimitiveType, this.indexCount) * (this.instancing?.count ?? 1);
  }

  /** Whether it casts a shadow: `castShadows`, for what has a surface. Points and lines cast none. */
  public override get hasShadow(): boolean {
    return this.castShadows && Primitives.areTriangles(this.drawPrimitiveType);
  }

  /**
   * How many indices of the bound index buffer a draw uses (the mesh's by
   * default; a terrain chunk changes it with its level of detail). The shadow
   * pass draws the same count.
   */
  public get indexCount(): number {
    return this.mesh?.meshData?.indexCount ?? 0;
  }

  /**
   * As `prepareView`, for what is drawn into the shadow maps.
   * @param _views Six frustum planes per shadow view.
   * @param _eye Where the camera is (not the light).
   */
  public prepareShadows(_views: readonly Float32Array[], _eye: vec3): void {}

  /** From the mesh's space to the world's: the entity's own matrix, unless what it draws is placed otherwise. */
  public get drawMatrix(): mat4 {
    return this.parent.transform.modelMatrix;
  }

  /**
   * The world bounding sphere of what this renderer draws, written to `out`,
   * for frustum culling. False when unknown (never culled).
   * @param {Sphere} out - The sphere object to write the world bounds into.
   * @returns {boolean} True if bounds were calculated, false otherwise.
   */
  public override worldBounds(out: Sphere): boolean {
    const local = Culling.localSphere(this.mesh?.meshData);
    if (!local || !this.parent) return false;
    Culling.transformSphere(out, local, this.parent.transform.modelMatrix);
    // A shader that moves the vertices (a graph's vertex offset) may draw beyond the mesh.
    out.radius += this.shader?.boundsMargin ?? 0;
    return true;
  }

  /**
   * Changes whenever the drawn shape changes without the transform moving
   * (skinned meshes posing): the shadow pass redraws cached views then.
   * @returns {number} The deformation version number.
   */
  public get deformationVersion(): number {
    return 0;
  }

  /** Instanced renderers: their instance buffer and how many to draw (null for one copy). */
  public get instancing(): InstanceSource | null {
    return null;
  }

  /**
   * The alpha under which texels of its main texture are thrown away: its
   * material's `alphaCutoff`, where its shader can; 0 for none.
   */
  public get alphaThreshold(): number {
    return this.shader?.cutsAlpha ? (this.shader.material as { alphaCutoff?: number } | undefined)?.alphaCutoff ?? 0 : 0;
  }

  /**
   * What it needs its shader compiled with. It may change at any time: until
   * the new variant is ready it goes on with the one it had. The cut is there
   * only while it is used: a discard anywhere costs the early depth test.
   */
  public get variant(): ShaderVariant {
    return this.alphaThreshold > 0 ? CUT : ShaderVariant.plain;
  }

  /** The last variant it drew with. */
  private drawnVariant: ShaderVariant | null = null;

  /** Its shader, with the program for this renderer selected; null while there is none ready. */
  protected readyShader(): Shader | null {
    const { shader, variant, drawnVariant } = this;
    if (!shader) return null;
    if (shader.select(variant)) {
      this.drawnVariant = variant;
      return shader;
    }
    return drawnVariant && shader.isReady(drawnVariant) && shader.select(drawnVariant) ? shader : null;
  }

  /**
   * Renderers whose texture is cut out by its alpha (leaf cards, torn cloth):
   * the texture, once loaded, and the cutoff, so their shadows are cut out too
   * (null otherwise).
   */
  public get alphaCut(): { texture: WebGLTexture; cutoff: number } | null {
    const cutoff = this.alphaThreshold;
    if (cutoff <= 0) return null;
    const texture = (this.shader?.material as { mainTex?: { glTexture?: WebGLTexture | null } } | undefined)?.mainTex?.glTexture;
    return texture ? { texture, cutoff } : null;
  }

  /**
   * The shader throws texels away (leaf cards): the GPU cannot skip its hidden
   * pixels early, so the opaque pass draws it last.
   */
  public override get alphaCutoutDraw(): boolean {
    return this.alphaThreshold > 0;
  }

  /**
   * A transparent mesh whose shader reads the scene behind it, from the textures
   * at SCENE_COPY_UNITS: views that draw one copy their colour and depth first.
   */
  public override get readsScene(): boolean {
    return this.shader?.readsScene ?? false;
  }

  /**
   * A mesh whose shader reads the sky's cubemap, at REFLECTION_UNITS.sky: it is
   * kept up to date while one of them is in sight.
   */
  public override get reflectsSky(): boolean {
    return this.shader?.reflectsSky ?? false;
  }

  /** The time (s) its shader animates by. */
  public get time(): number {
    return this._time;
  }

  /** Whether the mesh data is saved in the scene (false when it comes from a model file). */
  public get serializesMesh(): boolean {
    return true;
  }

  /** Whether its shader, with the material, is saved in the scene (false when something else gives it, as a baked prop does). */
  public get serializesShader(): boolean {
    return true;
  }

  /** Skinned renderers: the texture holding their joint matrices (null otherwise). */
  public get jointTexture(): WebGLTexture | null {
    return null;
  }

  /**
   * Updates the renderer's internal state.
   * @override
   * @param {number} elapsed - The time elapsed since the last update in milliseconds.
   * @returns {void}
   */
  override update(elapsed: number): void {
    super.update(elapsed);
    this._time += elapsed;
  }

  /**
   * Sets this object's gl instance.
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @returns {void}
   */
  public override setGl(gl: WebGL2RenderingContext): void {
    if (gl === this._gl) return;
    super.setGl(gl);
    this.gpuMesh = new GpuMesh(gl);
  }

}