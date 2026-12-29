import { mat3, mat4, vec3 } from "gl-matrix";
import { Vector3 } from "../../core";
import { CanvasViewport } from "../../core/canvas-viewport";
import { Mesh } from "../../core/mesh";
import { ObjectInstanciator } from "../../core/object-instanciator";
import { Camera } from "../../entities";
import { FaceWinding, RenderLayer } from "../../enums";
import { GLPrimitiveType } from "../../enums/gl-primitive-type.enum";
import { BlendingDestinationFactor, BlendingSourceFactor } from "../../enums/gl/blend.enum";
import { CullFace } from "../../enums/gl/cull-face.enum";
import { DephFunction } from "../../enums/gl/deph-function.enum";
import { ShaderUniformsEnum } from "../../enums/shader-uniforms.enum";
import { BlendingMode } from "../../interfaces/blend-mode";
import { JsonSerializedData } from "../../interfaces/json-serialized-data";
import { IRendererBehaviour } from "../../interfaces/renderer-behaviour";
import { ColorMaterial as Material } from "../../materials";
import { Shader } from "../../shaders/shader";
import { ShaderVariant } from "../../shaders/shader-variant";
import { Resources } from "../../core/resources/resources";
import type { ResourceHandle } from "../../core/resources/resource-cache";
import { MaterialAssets } from "../../materials/material-assets";
import { GpuMesh } from "../../core/render/gpu-mesh";
import { MeshUpload } from "../../core/render/mesh-upload";
import { Primitives } from "../../core/render/primitives";
import { Sphere, Culling } from "../../core/render/culling";
import type { InstanceSource } from "../../core/render/instancing";
import { EntityBehaviour } from "../entity-behaviour";
import { defineInspector } from "../../core/inspector/inspector-spec";

// Reused by every draw.
const inverseTranspose = mat4.create();
const modelViewProjection = mat4.create();
const normalMatrix = mat3.create();

const CUT = ShaderVariant.of('ALPHA_CUT');

/**
 * The base class for all renderer behaviours, responsible for drawing meshes to the canvas.
 * This class handles the core rendering logic, including setting up WebGL states, managing shaders, and drawing meshes.
 * @augments {EntityBehaviour}
 * @implements {IRendererBehaviour}
 */
export class RendererBehaviour extends EntityBehaviour implements IRendererBehaviour {

  /**
   * The WebGL framebuffer object used for off-screen rendering.
   * @protected
   * @type {WebGLFramebuffer | null}
   */
  protected _framebuffer: WebGLFramebuffer | null = null;
  /**
   * The WebGL renderbuffer object for depth testing in off-screen rendering.
   * @protected
   * @type {WebGLRenderbuffer | null}
   */
  protected _depthRenderbuffer: WebGLRenderbuffer | null = null;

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
      statsGroup: { hidden: true },
      materialHandle: { hidden: true },
      castShadows: { header: 'Shadows and reflections', order: 0, label: 'Casts shadows' },
      inReflections: { header: 'Shadows and reflections', order: 2, label: 'Shows in reflections' },
      renderLayer: { header: 'Drawing', order: 0, enum: RenderLayer, label: 'Order', tooltip: 'When it is drawn: transparent objects after the opaque ones' },
      enableBlend: { header: 'Drawing', order: 1, label: 'Blending', tooltip: 'Mixes its colour with what is behind it, by its opacity' },
      enableCullFace: { header: 'Drawing', order: 2, label: 'Hide faces', tooltip: 'Skips the faces turned away, as a closed mesh never shows them' },
      cullFace: { header: 'Drawing', order: 3, enum: CullFace, label: 'Hidden faces' },
      faceWinding: { header: 'Drawing', order: 4, enum: FaceWinding, label: 'Front faces', tooltip: 'Which order of its corners makes a face the front one' },
      enableDephTest: { header: 'Drawing', order: 5, label: 'Hidden by what is in front' },
      dephMode: { header: 'Drawing', order: 6, enum: DephFunction, label: 'Drawn when its depth is' },
      writeToDephBuffer: { header: 'Drawing', order: 7, label: 'Hides what is behind' },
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
  public enableDephTest = true;
  /**
   * Determines if blending is enabled.
   * @type {boolean}
   */
  public enableBlend = true;
  /**
   * Determines if writing to the depth buffer is enabled.
   * @type {boolean}
   */
  public writeToDephBuffer = true;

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
   * @type {DephFunction}
   */
  public dephMode: DephFunction = DephFunction.Less;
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

  /** Whether the reflection probes see it. */
  public inReflections: boolean = true;

  /**
   * The height of a level surface that everything transparent is either above or
   * below (water); null for the others. How far its middle is says nothing of
   * what is in front of it.
   */
  public get levelHeight(): number | null {
    return null;
  }
 
  /**
   * Creates an instance of RendererBehaviour.
   * @param {WebGL2RenderingContext} _gl - The WebGL2 rendering context.
   */
  constructor(public _gl: WebGL2RenderingContext) {
    super();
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

    if (this.enableDephTest) {
      this._gl.enable(this._gl.DEPTH_TEST);
      this._gl.depthFunc(this.dephMode);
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

    this._gl.depthMask(this.writeToDephBuffer);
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
   * Sets the current render target to a specific texture.
   * This function creates or reuses a Framebuffer Object (FBO) and attaches the provided texture.
   * All subsequent drawing calls will be rendered to this texture.
   * @param {WebGLTexture} texture - The texture to which the scene will be rendered.
   * @param {number} width - The width of the render target.
   * @param {number} height - The height of the render target.
   * @returns {void}
   */
  public setRenderTarget(texture: WebGLTexture, width: number, height: number): void {
    if (!this._gl) return;

    if (!this._framebuffer) {
      this._framebuffer = this._gl.createFramebuffer();
    }
    this._gl.bindFramebuffer(this._gl.FRAMEBUFFER, this._framebuffer);

    this._gl.framebufferTexture2D(
      this._gl.FRAMEBUFFER,
      this._gl.COLOR_ATTACHMENT0,
      this._gl.TEXTURE_2D,
      texture,
      0 // Mipmap level
    );


    if (!this._depthRenderbuffer) {
      this._depthRenderbuffer = this._gl.createRenderbuffer();
    }
    this._gl.bindRenderbuffer(this._gl.RENDERBUFFER, this._depthRenderbuffer);
    this._gl.renderbufferStorage(this._gl.RENDERBUFFER, this._gl.DEPTH_COMPONENT16, width, height);
    this._gl.framebufferRenderbuffer(
      this._gl.FRAMEBUFFER,
      this._gl.DEPTH_ATTACHMENT,
      this._gl.RENDERBUFFER,
      this._depthRenderbuffer
    );

    const status = this._gl.checkFramebufferStatus(this._gl.FRAMEBUFFER);
    if (status !== this._gl.FRAMEBUFFER_COMPLETE) {
      console.error("Framebuffer not complete!", status);
    }

    this._gl.viewport(0, 0, width, height);
  }

  /**
   * Clears the current render target and returns rendering to the main canvas.
   * This function unbinds the Framebuffer Object and restores the original viewport.
   * @returns {void}
   */
  public clearRenderTarget(): void {
    if (!this._gl) return;
    this._gl.bindFramebuffer(this._gl.FRAMEBUFFER, null);
    this._gl.viewport(0, 0, CanvasViewport.rendererWidth, CanvasViewport.rendererHeight);
  }

  /**
   * Starts a new rendering pass to a specific off-screen texture.
   * This function sets up the render target and clears its contents.
   * @param {WebGLTexture} texture - The texture to which the scene will be rendered.
   * @param {number} width - The width of the render target.
   * @param {number} height - The height of the render target.
   * @param {[number, number, number, number]} [clearColor] - The color to clear the framebuffer with. Defaults to a transparent black.
   * @returns {void}
   */
  public startPass(texture: WebGLTexture, width: number, height: number, clearColor: [number, number, number, number] = [0, 0, 0, 0]): void {
    this.setRenderTarget(texture, width, height);
    this._gl.clearColor(clearColor[0], clearColor[1], clearColor[2], clearColor[3]);
    this._gl.clear(this._gl.COLOR_BUFFER_BIT | this._gl.DEPTH_BUFFER_BIT);
  }

  /**
   * Ends the current rendering pass and switches back to the default framebuffer (the canvas).
   * @returns {void}
   */
  public endPass(): void {
    this.clearRenderTarget();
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
      shader: this.shader?.toJsonObject(),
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
    'enableDephTest',
    'dephMode',
    'writeToDephBuffer',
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
    const self = this as Record<string, any>;
    for (const key of RendererBehaviour.DRAW_SETTINGS) {
      const value = jsonObject[key];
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
    if (jsonObject["mesh"]) this.mesh.fromJson(jsonObject["mesh"]);
    this.readDrawSettings(jsonObject);
  }

  /** The one buffer `drawPoint` and `drawLine` write over. */
  private get toolBuffer(): WebGLBuffer | null {
    if (!this.gpuMesh.ready) this.gpuMesh.use({ ...MeshUpload.none(), position: this._gl.createBuffer() });
    return this.gpuMesh.buffers.position;
  }

  /**
   * Draws a single point at the specified coordinates using the current shader.
   * This method temporarily uses a vertex buffer to upload the point's data and draws it using GL_POINTS.
   * @param {Vector3} point - The 3D coordinates of the point to draw`.
   * @returns {void}
   * @param {number} [pointSize=10.0] - The size of the point to draw.
   * @param {Shader} [shader=this.shader] - The shader to use for drawing.
   */
  public drawPoint(point: Vector3, pointSize: number = 10.0, shader: Shader = this.shader!): void {
    if (!this._gl || !shader?.shaderProgram) {
      console.warn("Renderer is not fully initialized. Cannot draw point.");
      return;
    }

    // Set the primitive type for a point
    this.drawPrimitiveType = GLPrimitiveType.POINTS;
    // Use the main shader and set uniforms
    shader.use();
    this.setShaderVariables();

    shader.setFloat('u_pointSize', pointSize);
    // Bind the vertex buffer and upload point data
    this._gl.bindBuffer(this._gl.ARRAY_BUFFER, this.toolBuffer);
    this._gl.bufferData(this._gl.ARRAY_BUFFER, new Float32Array(point.vector), this._gl.STATIC_DRAW);

    // Get the position attribute location and enable it
    const positionAttributeLocation = this._gl.getAttribLocation(shader.shaderProgram, ShaderUniformsEnum.A_POSITION);
    this._gl.enableVertexAttribArray(positionAttributeLocation);

    // Point the attribute to the buffer
    this._gl.vertexAttribPointer(positionAttributeLocation, 3, this._gl.FLOAT, false, 0, 0);

    // Draw the single point
    this._gl.drawArrays(this._gl.POINTS, 0, 1);

    // Clean up
    this._gl.disableVertexAttribArray(positionAttributeLocation);
    this._gl.bindBuffer(this._gl.ARRAY_BUFFER, null);
    shader.release()
  }

  /**
   * Draws a line between two specified coordinates using the current shader.
   * This method temporarily uses a vertex buffer to upload the line's data and draws it using GL_LINES.
   * @param {Vector3} start - The 3D coordinates of the line's starting point, e.g., `[x, y, z]`.
   * @param {Vector3} end - The 3D coordinates of the line's ending point, e.g., `[x, y, z]`.
   * @returns {void}
   */
  public drawLine(start: Vector3, end: Vector3): void {
    if (!this._gl || !this.shader?.shaderProgram) {
      console.warn("Renderer is not fully initialized. Cannot draw line.");
      return;
    }

    // Combine the start and end points into a single vertex array
    const lineVertices = [...start.vector, ...end.vector];

    // Set the primitive type for a line
    this.drawPrimitiveType = GLPrimitiveType.LINES;

    // Use the main shader and set uniforms
    this.shader.use();
    this.setShaderVariables();

    // Bind the vertex buffer and upload line data
    this._gl.bindBuffer(this._gl.ARRAY_BUFFER, this.toolBuffer);
    this._gl.bufferData(this._gl.ARRAY_BUFFER, new Float32Array(lineVertices), this._gl.STATIC_DRAW);

    // Get the position attribute location and enable it
    const positionAttributeLocation = this._gl.getAttribLocation(this.shader.shaderProgram!, ShaderUniformsEnum.A_POSITION);
    this._gl.enableVertexAttribArray(positionAttributeLocation);

    // Point the attribute to the buffer
    this._gl.vertexAttribPointer(positionAttributeLocation, 3, this._gl.FLOAT, false, 0, 0);

    // Draw the two vertices as a line
    this._gl.drawArrays(this._gl.LINES, 0, 2);

    // Clean up
    this._gl.disableVertexAttribArray(positionAttributeLocation);
    this._gl.bindBuffer(this._gl.ARRAY_BUFFER, null);
    this.shader.release();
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


  /**
   * Where it is drawn among the transparent renderers: lower first, and those
   * that tie farthest first. Its `sortOrder`; 2D renderers give their sorting layer and order.
   */
  public get drawOrder(): number {
    return this.sortOrder;
  }

  /** What its draws are counted as in the pipeline's `stats`. */
  public statsGroup = 'objects';

  /** Triangles (or other primitives) it draws now. */
  public get trianglesDrawn(): number {
    return Primitives.count(this.drawPrimitiveType, this.indexCount) * (this.instancing?.count ?? 1);
  }

  /** Whether it casts a shadow: `castShadows`, for what has a surface. Points and lines cast none. */
  public get hasShadow(): boolean {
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
   * Called before a view is culled, for renderers that choose what to draw by
   * what the view sees.
   * @param _planes The view's six frustum planes, in world space.
   * @param _eye Where the camera is.
   */
  public prepareView(_planes: Float32Array, _eye: vec3): void {}

  /**
   * The same for what is drawn into the shadow maps.
   * @param _views Six frustum planes per shadow view.
   * @param _eye Where the camera is (not the light).
   */
  public prepareShadows(_views: readonly Float32Array[], _eye: vec3): void {}

  /** Only casts shadows: never drawn itself. */
  public get shadowOnly(): boolean {
    return false;
  }

  /** Nothing to draw now: not a caster either. */
  public get isEmpty(): boolean {
    return false;
  }

  /** An opaque renderer that also draws something transparent, after all that is solid (`drawOverlay`). */
  public get hasOverlay(): boolean {
    return false;
  }

  /** Draws the transparent part of an opaque renderer that has one (`hasOverlay`). */
  public drawOverlay(): void {}

  /** From the mesh's space to the world's: the entity's own matrix, unless what it draws is placed otherwise. */
  public get drawMatrix(): mat4 {
    return this.parent.transform.modelMatrix;
  }

  /**
   * Called by the render pipeline once per camera, before the shadow and
   * geometry passes. Skinned renderers update their joint matrices here.
   */
  public beforeRender(): void {}

  /**
   * The world bounding sphere of what this renderer draws, written to `out`,
   * for frustum culling. False when unknown (never culled).
   * @param {Sphere} out - The sphere object to write the world bounds into.
   * @returns {boolean} True if bounds were calculated, false otherwise.
   */
  public worldBounds(out: Sphere): boolean {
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
  public get alphaCutoutDraw(): boolean {
    return this.alphaThreshold > 0;
  }

  /**
   * A transparent mesh whose shader reads the scene behind it, from the textures
   * at SCENE_COPY_UNITS: views that draw one copy their colour and depth first.
   */
  public get readsScene(): boolean {
    return this.shader?.readsScene ?? false;
  }

  /**
   * A mesh whose shader reads the sky's cubemap, at REFLECTION_UNITS.sky: it is
   * kept up to date while one of them is in sight.
   */
  public get reflectsSky(): boolean {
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
  public setGl(gl: WebGL2RenderingContext) {
    if (gl === this._gl) return;
    this._gl = gl;
    this.gpuMesh = new GpuMesh(gl);
  }

}