import { Resources } from '../core/resources/resources';
import { mat4, mat3, vec4, vec3, vec2 } from 'gl-matrix';
import { ShaderUniformsEnum } from '../enums/shader-uniforms.enum';
import { JsonSerializable } from '../core/json-serializable';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { ColorMaterial } from '../materials/color-material';
import { Texture } from '../textures/texture';
import { v4 as uuidv4 } from 'uuid';
import { ObjectInstanciator } from '../core';
import { ShaderSources } from './shader-sources';
import { SHADER_INCLUDES } from './shader-includes';
import type { InstanceSource } from '../core/render/instancing';
import { LoadingWork } from '../core/loading/loading-work';
import { ProgramQueue } from '../core/loading/program-queue';
import { ProgramState, UniformKind, UniformNames } from '../core/render/program-state';
import type { GpuMesh } from '../core/render/gpu-mesh';
import type { MeshBuffers } from '../core/render/mesh-buffers';

/** Draws a mesh's depth with its own vertex stage (Shader.shadowShader). */
export interface ShadowShader {
  /** Changes when the shadow would: shadow views are drawn again then. */
  readonly version: string;
  /**
   * Puts the shader in use for a draw, with the mesh's buffers bound.
   * @param mesh The mesh on the GPU.
   * @param world The mesh's matrix.
   * @param light The shadow view's matrix (projection * view).
   * @param skin The joint matrices' texture of a skinned mesh, or null.
   * @param instances The instances, or null for one copy.
   * @returns The shader, or null while it is not ready.
   */
  begin(mesh: GpuMesh, world: mat4, light: mat4, skin: WebGLTexture | null, instances: InstanceSource | null): Shader | null;
}

/**
  A class that manages the creation, compilation, and usage of WebGL shader programs, including handling vertex attributes and uniforms.
 * @augments {JsonSerializable}
 */
export class Shader extends JsonSerializable {
  protected override _className = 'Shader';

  /**
    A map of string keys to URLs for reusable shader function files.
   * @type {{ [key: string]: string }}
   */
  public static SHADER_FUNCTIONS: { [key: string]: string } = SHADER_INCLUDES;

  /**
   * Pre-fetches all reusable shader functions defined in SHADER_FUNCTIONS to ensure they are loaded by the resource manager.
   */
  public static preFetchFunctionsGlsl(): void {
    for (const a of Object.values(Shader.SHADER_FUNCTIONS)) {
      Resources.for().getShader(a);
    }
  }

  /**
   * Instantiates a new Shader object.
   * @param gl The WebGL2RenderingContext.
   * @param material The material associated with this shader.
   * @returns A new Shader instance.
   */
  public static instanciate(
    gl: WebGL2RenderingContext,
    material: ColorMaterial,
  ): Shader {
    return new Shader(gl, material);
  }

  /**
   * Gets the compiled WebGLProgram associated with this shader.
   * @returns {WebGLProgram} The shader program.
   */
  public get shaderProgram(): WebGLProgram {
    return this._shaderProgram;
  }
  public _shaderProgram!: WebGLProgram;

  /**
   * How far (m) its vertex stage may move the mesh's vertices from where the
   * mesh has them: its renderer's culling bounds grow by as much.
   */
  public get boundsMargin(): number {
    return 0;
  }

  /**
   * Whether it reads the scene behind the mesh (SCENE_COPY_UNITS), as a shader
   * graph with scene colour or depth does. Its renderer then asks for the copy.
   */
  public get readsScene(): boolean {
    return false;
  }

  /** Whether its surface shows the sky's cubemap, which is then kept up to date while it is in sight. */
  public get reflectsSky(): boolean {
    return false;
  }

  /**
   * What draws this shader's meshes into the shadow maps, when it moves their
   * vertices (a shader graph's vertex stage); null for the usual casters.
   */
  public get shadowShader(): ShadowShader | null {
    return null;
  }

  /**
   * Checks if the shader has been successfully initialized.
   * @returns {boolean} True if initialized, false otherwise.
   */
  public get initialized() {
    return this._initialized;
  }
  protected _initialized: boolean = false;

public fragmentSource: string | null = null;
  public vertexSource: string | null = null;

  /**
   * Preprocessor defines compiled into both stages (e.g. `SKINNED`), added
   * right after `#version`. Set them before `initialize()`.
   * @type {string[]}
   */
  public defines: string[] = [];

  /**
   * Shares the linked program with every other shader that has the same
   * sources and defines on the same context (set before `initialize()`): for
   * many renderers of one kind, such as grass tiles. A shared program is never
   * deleted. Uniforms are per program, so every draw must set the ones it uses.
   * The engine's own shaders, not changed, always share theirs: linking a
   * program holds up the page, in Firefox for a good part of a second each.
   * @type {boolean}
   */
  public shareProgram = false;

  /**
   * One of the engine's own shaders with its own sources: it shares its program
   * whatever `shareProgram` says. Classes made from them may set uniforms only
   * once, so they are not unless they say so.
   */
  protected get isBuiltIn(): boolean {
    return false;
  }

  private static readonly sharedPrograms = new WeakMap<WebGL2RenderingContext, Map<string, WebGLProgram>>();
  /**
   * The program in use is shared with other shaders: compiling a new one or
   * destroying this shader leaves it alone. Subclasses that share programs
   * their own way (TerrainShader) set it.
   */
  protected usesSharedProgram = false;

  /**
   * Creates an instance of the Shader.
   * @param gl The WebGL2RenderingContext.
   * @param material The ColorMaterial instance to use for this shader.
   * @param fragUri The URI for the fragment shader source.
   * @param vertexUri The URI for the vertex shader source.
   */
  constructor(
    protected gl: WebGL2RenderingContext,
    public material: ColorMaterial,
    public fragUri: string = ShaderSources.frag.color,
    public vertexUri: string = ShaderSources.vertex.default,
  ) {
    super('Shader');
    this._serializationIgnoreKeys.push('recompiling', 'recompileAgain', 'ownUniforms', 'useOwn', 'useOwnProgram');
    this._uuid = uuidv4();
  }

  /**
   * Asynchronously initializes the shader program by loading, preprocessing, and compiling the vertex and fragment shaders.
   * @returns {Promise<boolean>} True if initialization was successful, false otherwise.
   */
  public async initialize(): Promise<boolean> {
    if (this._initialized) {
      return true;
    }
    return LoadingWork.track(this.build());
  }

  /** Reads the sources and makes the program, or takes the one there is with the same sources. */
  private async build(): Promise<boolean> {
    const keys: string[] = Object.keys(Shader.SHADER_FUNCTIONS);

    let vsSource = await Resources.for().getShader(this.vertexUri);
    let fsSource = await Resources.for().getShader(this.fragUri);

    if (vsSource.trim().startsWith('<')) {
      console.warn(`[Shader Warning] Vertex source from ${this.vertexUri} starts with '<'. It may be HTML.`);
    }
    if (fsSource.trim().startsWith('<')) {
      console.warn(`[Shader Warning] Fragment source from ${this.fragUri} starts with '<'. It may be HTML.`);
    }

    for (const obkey of keys) {
      if (fsSource.includes(obkey) || vsSource.includes(obkey)) {
        const url: string = Shader.SHADER_FUNCTIONS[obkey] as string;
        const text = await Resources.for().getShader(url);
        fsSource = fsSource.replaceAll(obkey, text);
        vsSource = vsSource.replaceAll(obkey, text);
      }
    }
    
    vsSource = this.editSource(vsSource, 'vertex');
    fsSource = this.editSource(fsSource, 'fragment');
    vsSource = Shader.withDefines(vsSource, this.defines);
    fsSource = Shader.withDefines(fsSource, this.defines);

    const link = () => this.link(vsSource, fsSource);
    return ProgramQueue.spread ? ProgramQueue.run(link) : link();
  }

  private link(vsSource: string, fsSource: string): boolean {
    const share = this.shareProgram || this.isBuiltIn;
    const shareKey = share ? `${vsSource}\u0000${fsSource}` : '';
    if (share) {
      const shared = Shader.sharedPrograms.get(this.gl)?.get(shareKey);
      if (shared) {
        this._shaderProgram = shared;
        this.ownUniforms.clear();
        this.usesSharedProgram = true;
        this._initialized = true;
        return true;
      }
    }

    const vertexShader = this.compileShader(
      this.gl,
      this.gl.VERTEX_SHADER,
      vsSource,
      this.vertexUri
    );
    const fragmentShader = this.compileShader(
      this.gl,
      this.gl.FRAGMENT_SHADER,
      fsSource,
      this.fragUri
    );

    if (!vertexShader || !fragmentShader) {
      return false;
    }
    this._shaderProgram = this.createProgram(
      this.gl,
      vertexShader,
      fragmentShader,
    ) as WebGLProgram;
    this.ownUniforms.clear();
    if (share && this._shaderProgram) {
      let programs = Shader.sharedPrograms.get(this.gl);
      if (!programs) Shader.sharedPrograms.set(this.gl, (programs = new Map()));
      programs.set(shareKey, this._shaderProgram);
      this.usesSharedProgram = true;
    }
    this._initialized = true;
    return true;
  }

  /**
   * Changes a stage's source after its includes are in place and before the
   * defines: subclasses that put code of their own into a template (the
   * shader graph's) override it.
   * @param source The stage's source.
   * @param stage Which stage it is.
   * @returns The source to compile.
   */
  protected editSource(source: string, stage: 'vertex' | 'fragment'): string {
    void stage;
    return source;
  }

  /**
   * Inserts `#define` lines after the `#version` line of a GLSL source.
   * @param source The original GLSL source code.
   * @param defines An array of define strings (e.g., 'SKINNED').
   * @returns The source code with defines prepended after the version directive.
   */
  public static withDefines(source: string, defines: string[]): string {
    if (!defines.length) return source;
    const lines = defines.map((d) => `#define ${d}`).join('\n') + '\n';
    const version = /^\s*#version[^\n]*\n/.exec(source);
    return version ? source.slice(0, version[0].length) + lines + source.slice(version[0].length) : lines + source;
  }

  /** Tells the program what the mesh about to be drawn has, where it asks (shader graphs that read vertex colours or a second uv). */
  public describeMesh(buffers: Readonly<MeshBuffers>): void {
    const state = this.programState;
    if (state.uniform('u_vertexColors')) this.setFloat('u_vertexColors', buffers.color ? 1 : 0);
    if (state.uniform('u_vertexUv2')) this.setFloat('u_vertexUv2', buffers.uv2 ? 1 : 0);
  }

  /**
   * Activates this shader program for rendering.
   */
  public use(): void {
    if (!this._shaderProgram || !(this._initialized || this.recompiling)) {
      return;
    }
    this.gl.useProgram(this._shaderProgram);
    if (this.isBuiltIn) this.claimProgram(this.programState);
  }

  /**
   * Releases resources associated with the shader.
   */
  public release(): void {}

  /**
   * Loads material-specific data (like color) into the shader uniforms.
   */
  public loadDataIntoShader(): void {
    if (!this.material) return;
    this.use();
    const material = this.material as ColorMaterial;
    if (material)
      this.setVec4(ShaderUniformsEnum.U_MAT_COLOR, material.color.toVec4());
  }

  /**
   * Sets a 4x4 matrix uniform in the shader.
   * @param name The uniform name.
   * @param value The mat4 value.
   */
  public setMat4(name: string, value: mat4): void {
    this.send(name, 'mat4', value);
  }

  /**
   * Sets a 3x3 matrix uniform in the shader.
   * @param name The uniform name.
   * @param value The mat3 value.
   */
  public setMat3(name: string, value: mat3): void {
    this.send(name, 'mat3', value);
  }

  /**
   * Sets a vec4 uniform in the shader.
   * @param name The uniform name.
   * @param vec The vec4 value.
   */
  public setVec4(name: string, vec: vec4): void {
    this.send(name, 'vec4', vec);
  }

  /**
   * Sets a vec3 uniform in the shader.
   * @param name The uniform name.
   * @param vec The vec3 value.
   */
  public setVec3(name: string, vec: vec3): void {
    this.send(name, 'vec3', vec);
  }

  /**
   * Sets a vec2 uniform in the shader.
   * @param name The uniform name.
   * @param vec The vec2 value.
   */
  public setVec2(name: string, vec: vec2): void {
    this.send(name, 'vec2', vec);
  }

  /**
   * Sets a float uniform in the shader.
   * @param name The uniform name.
   * @param num The float value.
   */
  public setFloat(name: string, num: number): void {
    this.send(name, 'float', num);
  }

  /**
   * Sets an integer uniform in the shader.
   * @param name The uniform name.
   * @param num The integer value.
   */
  setInt(name: string, num: number) {
    this.send(name, 'int', num);
  }

  /**
   * Sets a uniform array of vec4 (or one vec4).
   * @param name The name of the uniform; an array is known by its plain name.
   * @param values Four floats per element.
   */
  public setVec4Array(name: string, values: Float32Array | number[]): void {
    this.send(name, 'vec4', values);
  }

  /** Sends a uniform's value, when the program has it and not that value already. */
  protected send(name: string, kind: UniformKind, value: number | ArrayLike<number>): void {
    const state = this.programState;
    if (this.isBuiltIn) {
      this.claimProgram(state);
      this.ownUniforms.add(name);
    }
    state.send(name, kind, value, this.useOwn);
  }

  /** The uniforms it has set, for the program it shares. */
  private readonly ownUniforms = new UniformNames();
  private readonly useOwn = (): void => this.use();

  /** Before a draw with a program shared by default: what others set in it, and not this shader, is taken back. */
  private claimProgram(state: ProgramState): void {
    state.claim(this, this.ownUniforms, this.useOwnProgram);
  }

  private readonly useOwnProgram = (): void => this.gl.useProgram(this._shaderProgram);

  /** The program's locations and last uniform values. */
  public get programState(): ProgramState {
    return ProgramState.of(this.gl, this._shaderProgram);
  }

  /**
   * Sets a texture uniform in the shader.
   * @param name The uniform name for the texture sampler.
   * @param texture The Texture object containing the GL texture handle.
   * @param textureIndex The texture unit index (e.g., 0 for GL_TEXTURE0).
   */
  public setTexture(
    name: string,
    texture: Texture,
    textureIndex: number,
  ): void {
    this.use();
    const location = this.programState.uniform(name);
    if (location) {
      this.gl.activeTexture(this.gl.TEXTURE0 + textureIndex);
      this.gl.bindTexture(this.gl.TEXTURE_2D, texture.glTexture);
      this.gl.uniform1i(location, textureIndex);
    }
  }

  /**
   * Compiles a single shader (vertex or fragment).
   * @param gl The WebGL2RenderingContext.
   * @param type The shader type (gl.VERTEX_SHADER or gl.FRAGMENT_SHADER).
   * @param source The GLSL source code string.
   * @param uri The URI associated with the shader source for logging.
   * @returns {WebGLShader | null} The compiled shader, or null on failure.
   */
  private compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    source: string,
    uri: string
  ): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) {
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const shaderType = type === gl.VERTEX_SHADER ? 'Vertex' : 'Fragment';
      const infoLog = gl.getShaderInfoLog(shader);
      
      const sourceLines = source.split('\n');
      const sourcePreview = sourceLines.slice(0, 15).join('\n') + (sourceLines.length > 15 ? '\n...' : '');

      console.error(`[Shader Compilation Error] ${shaderType} Shader failed: ${uri}`);
      console.error(`Info Log:\n${infoLog}`);
      console.error(`Source Preview:\n${sourcePreview}`);

      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  /**
   * Creates and links the final WebGLProgram from compiled shaders.
   * @param gl The WebGL2RenderingContext.
   * @param vertexShader The compiled vertex shader.
   * @param fragmentShader The compiled fragment shader.
   * @returns {WebGLProgram | null} The linked program, or null on failure.
   */
  private createProgram(
    gl: WebGL2RenderingContext,
    vertexShader: WebGLShader,
    fragmentShader: WebGLShader,
  ): WebGLProgram | null {
    const shaderProgram = gl.createProgram();
    if (!shaderProgram) {
      return null;
    }

    if (this._shaderProgram && !this.usesSharedProgram)
      this.gl.deleteProgram(this._shaderProgram);
    this.usesSharedProgram = false;

    gl.attachShader(shaderProgram, vertexShader);
    gl.attachShader(shaderProgram, fragmentShader);
    gl.linkProgram(shaderProgram);

    if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
      console.trace(
        'Unable to initialize the shader program:',
        gl.getProgramInfoLog(shaderProgram),
      );
      return null;
    }

    // Uniform blocks shared by every shader, filled once per frame by the pipeline.
    const blocks: [string, number][] = [['CameraBlock', 0], ['LightsBlock', 1], ['ShadowsBlock', 2]];
    for (const [name, binding] of blocks) {
      const blockIndex = gl.getUniformBlockIndex(shaderProgram, name);
      if (blockIndex !== gl.INVALID_INDEX) gl.uniformBlockBinding(shaderProgram, blockIndex, binding);
    }

    return shaderProgram;
  }

  /**
   * Forces a re-initialization of the shader, recompiling and relinking the program.
   */
  public recompile(): void {
    if (this.recompiling) {
      this.recompileAgain = true;
      return;
    }
    this.recompiling = true;
    this._initialized = false;
    void this.initialize().finally(() => {
      this.recompiling = false;
      if (!this.recompileAgain) return;
      this.recompileAgain = false;
      this.recompile();
    });
  }

  /** A new program is being made: until it is ready the one before still draws. */
  private recompiling = false;
  /** Something changed while it was being made. */
  private recompileAgain = false;

  /**
   * Adds or removes a preprocessor define; a shader already compiled is compiled again.
   * @param name The define.
   * @param on Whether the shader has it.
   */
  public setDefine(name: string, on: boolean): void {
    if (this.defines.includes(name) === on) return;
    this.defines = on ? [...this.defines, name] : this.defines.filter((d) => d !== name);
    if (this._shaderProgram) this.recompile();
  }

  /** Whether it can cut its main texture out by its alpha (the `ALPHA_CUT` define and `u_alphaCutoff`). */
  public get cutsAlpha(): boolean {
    return false;
  }

  /**
   * Releases all associated WebGL resources (buffers and program).
   */
  public destroy(): void {
    if (this._shaderProgram && !this.usesSharedProgram) this.gl.deleteProgram(this._shaderProgram);
    this._initialized = false;
  }

  /**
   * Serializes the shader object into a JSON structure.
   * @returns {JsonSerializedData} The serialized data.
   */
  public override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      uuid: this.uuid,
      type: this.constructor.name,
      fragUri: this.fragUri,
      vertexUri: this.vertexUri,
      material: this.material?.toJsonObject(),
    };
  }

  /**
   * Deserializes the shader object from a JSON structure.
   * @param jsonObject The data structure to load from.
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.deserializeAutomatically(jsonObject);
  }
}