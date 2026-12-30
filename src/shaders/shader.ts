import { mat4, mat3, vec4, vec3, vec2 } from 'gl-matrix';
import { ShaderUniformsEnum } from '../enums/shader-uniforms.enum';
import { JsonSerializable } from '../core/json-serializable';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { ColorMaterial } from '../materials/color-material';
import { Texture } from '../textures/texture';
import { v4 as uuidv4 } from 'uuid';
import { ShaderSources } from './shader-sources';
import { ShaderCode, ShaderStages } from './shader-code';
import { ShaderPrograms } from './shader-programs';
import { ShaderVariant } from './shader-variant';
import type { InstanceSource } from '../core/render/instancing';
import { ProgramState, UniformKind } from '../core/render/program-state';
import type { GpuMesh } from '../core/render/gpu-mesh';
import type { MeshBuffers } from '../core/render/mesh-buffers';

/** Draws a mesh's depth with its own vertex stage (Shader.shadowShader). */
export interface ShadowShader {
  /** Changes when the shadow would: shadow views are drawn again then. */
  readonly version: string;
  /**
   * Puts the shader in use for a draw, with the mesh's buffers bound.
   * @param variant What the mesh's renderer asks of its own shader.
   * @param mesh The mesh on the GPU.
   * @param world The mesh's matrix.
   * @param light The shadow view's matrix (projection * view).
   * @param skin The joint matrices' texture of a skinned mesh, or null.
   * @param instances The instances, or null for one copy.
   * @returns The shader, or null while it is not ready.
   */
  begin(variant: ShaderVariant, mesh: GpuMesh, world: mat4, light: mat4, skin: WebGLTexture | null, instances: InstanceSource | null): Shader | null;
}

/**
  Draws with a material: its code, its uniforms and the material's values in them. One shader serves renderers of every
  kind; each selects the variant it needs (`ShaderVariant`), compiled the first time it is asked for.
 * @augments {JsonSerializable}
 */
export class Shader extends JsonSerializable {
  protected override _className = 'Shader';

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

  /** The program in use: the last variant selected, or the first one ready. Undefined until then. */
  public get shaderProgram(): WebGLProgram | undefined {
    return this.programs.current?.program ?? undefined;
  }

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

  /** Whether it has a program to draw with. */
  public get initialized(): boolean {
    return !!this.shaderProgram;
  }

  /**
   * Its own preprocessor defines, compiled into both stages of every variant.
   * What depends on the mesh or on how it is drawn (`SKINNED`, `INSTANCED`)
   * its renderer asks for (`ShaderVariant`). Change them with `setDefine`.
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

  /** Its programs, one for each variant its renderers ask for. */
  private readonly programs: ShaderPrograms;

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
    this._serializationIgnoreKeys.push('programs', 'useOwn', 'useOwnProgram');
    const shader = this;
    this.programs = new ShaderPrograms(gl, {
      compose: (variant) => shader.compose(variant),
      get uris() { return { vertex: shader.vertexUri, fragment: shader.fragUri }; },
      get shares() { return shader.shareProgram || shader.isBuiltIn; },
    });
    this._uuid = uuidv4();
  }

  /**
   * Gets its program ready for a kind of renderer.
   * @param variant What the renderer needs it compiled with.
   * @returns Whether it compiled.
   */
  public initialize(variant: ShaderVariant = ShaderVariant.plain): Promise<boolean> {
    return this.programs.build(variant);
  }

  /**
   * Makes a variant the one in use from now on, for uniforms and draws. One
   * that was never asked for starts to compile.
   * @returns Whether it is ready; while it is not, the one before stays.
   */
  public select(variant: ShaderVariant): boolean {
    return this.programs.select(variant);
  }

  /** Whether a variant can be drawn now. */
  public isReady(variant: ShaderVariant): boolean {
    return this.programs.isReady(variant);
  }

  /** How many of its variants are ready. */
  protected get programsReady(): number {
    return this.programs.ready;
  }

  /** The code of a variant, or null when it cannot be made. */
  private async compose(variant: ShaderVariant): Promise<ShaderStages | null> {
    if (!(await this.prepare(variant))) return null;
    const { vertex, fragment } = await ShaderCode.read(this.vertexUri, this.fragUri), defines = [...this.defines, ...variant.defines];
    return {
      vertex: ShaderCode.withDefines(this.editSource(vertex, 'vertex'), defines),
      fragment: ShaderCode.withDefines(this.editSource(fragment, 'fragment'), defines),
    };
  }

  /**
   * Called before its code is put together, each time: subclasses load what
   * they need for it, or set their defines.
   * @returns Whether it can go on.
   */
  protected prepare(variant: ShaderVariant): boolean | Promise<boolean> {
    void variant;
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

  /** Tells the program what the mesh about to be drawn has, where it asks (shader graphs that read vertex colours or a second uv). */
  public describeMesh(buffers: Readonly<MeshBuffers>): void {
    const state = this.programState;
    if (state.uniform('u_vertexColors')) this.setFloat('u_vertexColors', buffers.color ? 1 : 0);
    if (state.uniform('u_vertexUv2')) this.setFloat('u_vertexUv2', buffers.uv2 ? 1 : 0);
  }

  /** Who keeps its program in use while something is drawn, and which. */
  private static held: { shader: Shader; program: WebGLProgram } | null = null;

  /**
   * Puts its program in use for a whole draw: until `letGo`, asking for it again costs nothing.
   * Nothing else may take the program away meanwhile without a shader's `use`.
   */
  public hold(): void {
    Shader.held = null;
    this.use();
    const program = this.shaderProgram;
    if (program) Shader.held = { shader: this, program };
  }

  /** The end of the draw `hold` was for. */
  public letGo(): void {
    Shader.held = null;
  }

  /**
   * Activates this shader program for rendering.
   */
  public use(): void {
    const program = this.shaderProgram;
    if (!program) return;
    if (Shader.held?.shader === this && Shader.held.program === program) return;
    Shader.held = null;
    this.gl.useProgram(program);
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
    const slot = this.programs.current;
    if (!slot) return;
    const state = this.programState;
    if (this.isBuiltIn) {
      if (!state.isUsedBy(this)) this.claimProgram(state);
      slot.uniforms.add(name);
    }
    state.send(name, kind, value, this.useOwn);
  }

  private readonly useOwn = (): void => this.use();

  /** Before a draw with a program shared by default: what others set in it, and not this shader, is taken back. */
  private claimProgram(state: ProgramState): void {
    state.claim(this, this.programs.current!.uniforms, this.useOwnProgram);
  }

  private readonly useOwnProgram = (): void => this.gl.useProgram(this.shaderProgram!);

  /** The program's locations and last uniform values. */
  public get programState(): ProgramState {
    return this.programs.currentState ?? ProgramState.of(this.gl, this.shaderProgram!);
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

  /** Compiles every program it has again, after its code changed. Until each is ready the one before still draws. */
  public recompile(): void {
    void this.programs.rebuild();
  }

  /** The same, to wait for: whether they all compiled. */
  protected rebuildPrograms(): Promise<boolean> {
    return this.programs.rebuild();
  }

  /**
   * Adds or removes one of its defines; what was compiled is compiled again.
   * @param name The define.
   * @param on Whether the shader has it.
   */
  public setDefine(name: string, on: boolean): void {
    if (this.defines.includes(name) === on) return;
    this.useDefines(on ? [...this.defines, name] : this.defines.filter((d) => d !== name));
  }

  /** Changes all its defines, when they are not those already. */
  protected useDefines(defines: string[]): void {
    if (defines.length === this.defines.length && defines.every((d, i) => d === this.defines[i])) return;
    this.defines = defines;
    this.recompile();
  }

  /** Whether it can cut its main texture out by its alpha (the `ALPHA_CUT` define and `u_alphaCutoff`). */
  public get cutsAlpha(): boolean {
    return false;
  }

  /** Frees its programs, but those it shares. Its material and textures may be in use elsewhere and stay. */
  public destroy(): void {
    this.programs.destroy();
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