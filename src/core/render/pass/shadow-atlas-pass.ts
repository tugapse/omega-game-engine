import { GpuMesh } from '../gpu-mesh';
import { VertexAttributes } from '../vertex-attributes';
import { InstancedMeshRendererBehaviour } from '../../../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { ProgramState } from '../program-state';
import { mat4 } from "gl-matrix";
import { RendererBehaviour } from "../../../behaviours";
import { SceneEntity } from "../../../entities";
import { ShaderUniformsEnum } from "../../../enums";
import { EMBEDDED_SHADERS } from "../../../shaders/embedded-shaders";
import { Shader } from "../../../shaders/shader";
import type { UnlitMaterial } from "../../../materials/unlit-material";
import { ShaderSources } from "../../../shaders/shader-sources";
import { RenderTarget } from "../render-target";
import { MAX_SHADOW_VIEWS, SHADOW_ATLAS_SIZE, ShadowFilter, SHADOWS_LAYOUT, ShadowPlan, ShadowPlanner } from "../shadows";
import { Sphere, Culling } from "../culling";
import { Light } from "../../../entities/lights/light";
import { FULL_INSTANCES, InstanceBatch, InstanceLayout, InstanceSource, Instancing } from "../instancing";

/** Uniform block binding point of `ShadowsBlock`. */
export const SHADOWS_BINDING_POINT = 2;
/** Texture unit the lit shader samples the atlas from (`u_shadowAtlasMap`). */
export const SHADOW_ATLAS_UNIT = 2;
/** Texture unit of a skinned mesh's joint matrices (`u_jointTexture`). */
export const JOINT_TEXTURE_UNIT = 7;

/** What a caster looked like when the atlas was last drawn. */
interface CasterState {
  /** The model matrix of the caster. */
  matrix: Float32Array;
  /** Version identifier for the caster's state. */
  version: number;
  /** The position buffer associated with the caster. */
  buffer: WebGLBuffer | null;
  /** The texture that cuts it out, and at which alpha (null and 0: it is solid). */
  cutTexture: WebGLTexture | null;
  cutoff: number;
  /** What its own shadow shader draws now ('' for the usual casters). */
  shape: string;
  /** The bounding sphere of the caster. */
  bounds: Sphere;
  /** Whether the caster has bounds information. */
  hasBounds: boolean;
  /** Frame counter when this state was last seen. */
  seen: number;
}

/** What one atlas view holds. */
interface CachedView {
  /** The light source associated with this view. */
  light: Light;
  /** The light's view matrix. */
  matrix: Float32Array;
}

/** What the shadow pass did this frame (every camera), for profiling overlays. */
export interface ShadowStats {
  /** Views used, summed over the cameras drawn this frame. */
  views: number;
  /** Views redrawn (the others kept the depth they had). */
  redrawn: number;
  /** Caster draw calls this frame. */
  draws: number;
  /** Triangles in them. */
  triangles: number;
}

/** A shadow-caster program and its locations. */
interface CasterProgram {
  /** The compiled WebGL program. */
  program: WebGLProgram;
  /** The location of the position attribute. */
  position: number;
  /** The uniform location for the model matrix. */
  matrix: WebGLUniformLocation | null;
  /** The uniform location for the joint texture. */
  jointTexture: WebGLUniformLocation | null;
  /** Cut-out casters: the uv attribute, the texture, its place and the cutoff. */
  uv: number;
  mainTex: WebGLUniformLocation | null;
  cutoff: WebGLUniformLocation | null;
  uvScale: WebGLUniformLocation | null;
  uvOffset: WebGLUniformLocation | null;
}

/**
 * Draws the depth of every planned shadow view into one atlas (40962 by
 * default) and uploads the views (matrices, rectangles, biases) to ShadowsBlock.
 *
 * Views are cached: a view is redrawn only when its light matrix changed or a
 * caster inside it moved, posed, appeared or disappeared. Each view draws only
 * the casters whose bounds reach into it.
 */
export class ShadowAtlasPass {
  /** Name identifier for the pass. */
  readonly name = "ShadowAtlasPass";
  /** Strength of all shadows; shared with the pipeline settings (the editor's sun animates it). */
  public enabled = true;

  /** The render target used to store the shadow depth atlas. */
  private atlas: RenderTarget;
  /** Program for drawing plain meshes. */
  private plain: CasterProgram;
  /** Program for drawing skinned meshes. */
  private skinned: CasterProgram;
  /** Program for drawing instanced meshes. */
  private instanced: CasterProgram;
  /** Program for instanced meshes cut out by their texture's alpha (leaf cards). */
  private instancedCut: CasterProgram;
  /** The same for plain and for skinned meshes (torn cloth, fences). */
  private plainCut: CasterProgram;
  private skinnedCut: CasterProgram;
  /** Uniform buffer object for shadow data. */
  private ubo: WebGLBuffer;
  /** Data buffer for the shadow uniforms. */
  private uboData = new Float32Array(SHADOWS_LAYOUT.slots * 4);
  /** PCF taps the lit shader takes per shadow lookup. */
  public filter = ShadowFilter.Softer;
  /** False to redraw every view every frame (no cache). */
  public cacheViews = true;
  /** Statistics tracking for the pass. */
  public readonly stats: ShadowStats = { views: 0, redrawn: 0, draws: 0, triangles: 0 };

  /** Cache storing the state of each shadow view. */
  private cache: (CachedView | null)[] = [];
  /** Map tracking the state of each scene entity caster. */
  private casters = new Map<SceneEntity, CasterState>();
  /** Frame counter. */
  private frame = 0;
  /** Array to hold frustum planes for culling. */
  private readonly planes = new Float32Array(24);
  /** Default sphere used for bounding checks. */
  private readonly bounds = Culling.sphere();

  /**
   * Creates an instance of ShadowAtlasPass.
   * @param gl The WebGL2RenderingContext to use for rendering operations.
   */
  constructor(private gl: WebGL2RenderingContext) {
    this.atlas = this.createAtlas(SHADOW_ATLAS_SIZE);

    this.plain = ShadowAtlasPass.casterProgram(gl, []);
    this.skinned = ShadowAtlasPass.casterProgram(gl, ['SKINNED']);
    this.instanced = ShadowAtlasPass.casterProgram(gl, ['INSTANCED']);
    this.instancedCut = ShadowAtlasPass.casterProgram(gl, ['INSTANCED', 'ALPHA_CUT']);
    this.plainCut = ShadowAtlasPass.casterProgram(gl, ['ALPHA_CUT']);
    this.skinnedCut = ShadowAtlasPass.casterProgram(gl, ['SKINNED', 'ALPHA_CUT']);

    this.ubo = gl.createBuffer()!;
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo);
    gl.bufferData(gl.UNIFORM_BUFFER, this.uboData.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.UNIFORM_BUFFER, null);
  }

  /**
   * Gets the depth texture of the shadow atlas.
   * @returns The WebGLTexture representing the atlas depth.
   */
  get atlasTexture(): WebGLTexture | null {
    return this.atlas.depthTexture;
  }

  /**
   * Gets the side length of the shadow atlas in pixels.
   * @returns The atlas size.
   */
  get atlasSize(): number {
    return this.atlas.width;
  }

  /**
   * Zeroes `stats`; the pipeline calls it at the start of each frame.
   */
  resetStats(): void {
    this.stats.views = this.stats.redrawn = this.stats.draws = this.stats.triangles = 0;
  }

  /**
   * Forgets every cached view: the next frame redraws them all.
   */
  invalidate(): void {
    this.cache = [];
  }

  /**
   * Renders the plan's views that changed and uploads ShadowsBlock.
   * @param plan The shadow plan containing view data.
   * @param casters An array of scene entities that are potential shadow casters.
   */
  render(plan: ShadowPlan, casters: SceneEntity[]): void {
    const gl = this.gl;
    const views = this.enabled ? plan.views.slice(0, MAX_SHADOW_VIEWS) : [];
    this.stats.views += views.length;
    if ((plan.atlasSize ?? SHADOW_ATLAS_SIZE) !== this.atlas.width) {
      this.atlas.dispose();
      this.atlas = this.createAtlas(plan.atlasSize);
      this.invalidate();
    }
    if (!this.enabled || !this.cacheViews) this.invalidate();

    const changes = this.casterChanges(casters);
    const dirty = views.map((view, i) => this.isDirty(i, view.light, view.matrix, changes));

    if (dirty.some((d) => d)) {
      const cull = gl.isEnabled(gl.CULL_FACE);
      this.atlas.bind();
      gl.enable(gl.SCISSOR_TEST);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT); // back faces in the map: less acne on lit faces

      views.forEach((view, i) => {
        if (!dirty[i]) return;
        const { x, y, size } = view.rect;
        gl.viewport(x, y, size, size);
        gl.scissor(x, y, size, size);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        Culling.frustumPlanes(view.matrix, this.planes);
        for (const entity of casters) {
          const state = this.casters.get(entity);
          if (state?.hasBounds && !Culling.sphereInFrustum(this.planes, state.bounds.center, state.bounds.radius)) continue;
          this.drawDepth(entity, view.matrix);
        }
        this.cache[i] = { light: view.light, matrix: Float32Array.from(view.matrix) };
        this.stats.redrawn++;
      });
      this.cache.length = views.length;

      gl.disable(gl.SCISSOR_TEST);
      for (const p of [this.plain, this.skinned, this.instanced, this.instancedCut, this.plainCut, this.skinnedCut, ...this.full]) if (p.position >= 0) gl.disableVertexAttribArray(p.position);
      // Not what it was before: asking makes Firefox wait for the whole frame. Every renderer sets its own.
      gl.cullFace(gl.BACK);
      if (!cull) gl.disable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    ShadowPlanner.pack({ ...plan, views }, this.enabled, this.uboData, this.filter);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.uboData);
    gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, SHADOWS_BINDING_POINT, this.ubo);
  }

  /**
   * Binds the atlas for the lit shader (texture unit SHADOW_ATLAS_UNIT).
   */
  bindAtlas(): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + SHADOW_ATLAS_UNIT);
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.atlas.depthTexture);
    this.gl.activeTexture(this.gl.TEXTURE0);
  }

  /**
   * Updates the remembered state of every caster and returns the bounds of
   * what changed this frame (old and new place). `null` in the list means a
   * change with unknown bounds: every view is dirty.
   * @param casters An array of scene entities to check for state changes.
   * @returns An array of bounding spheres or null indicating a change.
   */
  private casterChanges(casters: SceneEntity[]): (Sphere | null)[] {
    const changes: (Sphere | null)[] = [];
    const frame = ++this.frame;
    for (const entity of casters) {
      const renderer = entity.getBehaviour(RendererBehaviour);
      const matrix = entity.transform.modelMatrix;
      const version = renderer?.deformationVersion ?? 0;
      const buffer = renderer?.gpuMesh.buffers.position ?? null;
      const cut = renderer?.alphaCut ?? null, cutTexture = cut?.texture ?? null, cutoff = cut?.cutoff ?? 0;
      const shape = renderer?.shader?.shadowShader?.version ?? '';
      let state = this.casters.get(entity);
      const same = !!state && state.version === version && state.buffer === buffer && state.cutTexture === cutTexture && state.cutoff === cutoff && state.shape === shape && ShadowAtlasPass.equal(state.matrix, matrix);
      if (state && same) { state.seen = frame; continue; }
      if (state) changes.push(state.hasBounds ? { center: Float32Array.from(state.bounds.center), radius: state.bounds.radius } : null);
      state ??= { matrix: new Float32Array(16), version, buffer, cutTexture, cutoff, shape, bounds: Culling.sphere(), hasBounds: false, seen: frame };
      state.matrix.set(matrix);
      state.version = version;
      state.buffer = buffer;
      state.cutTexture = cutTexture;
      state.cutoff = cutoff;
      state.shape = shape;
      state.seen = frame;
      state.hasBounds = !!renderer?.worldBounds(state.bounds);
      changes.push(state.hasBounds ? { center: Float32Array.from(state.bounds.center), radius: state.bounds.radius } : null);
      this.casters.set(entity, state);
    }
    for (const [entity, state] of this.casters) {
      if (state.seen === frame) continue;
      changes.push(state.hasBounds ? state.bounds : null);
      this.casters.delete(entity);
    }
    return changes;
  }

  /**
   * Determines if a specific shadow view needs to be redrawn based on cached state and caster movement.
   * @param index The index of the view in the plan.
   * @param light The light associated with the view.
   * @param matrix The view matrix for the view.
   * @param changes An array of bounding sphere changes from casters.
   * @returns True if the view is dirty and needs redrawing.
   */
  private isDirty(index: number, light: Light, matrix: mat4, changes: (Sphere | null)[]): boolean {
    const cached = this.cache[index];
    if (!cached || cached.light !== light || !ShadowAtlasPass.equal(cached.matrix, matrix)) return true;
    if (!changes.length) return false;
    Culling.frustumPlanes(matrix, this.planes);
    return changes.some((c) => !c || Culling.sphereInFrustum(this.planes, c.center, c.radius));
  }

  /**
   * Creates the depth render target (atlas) for shadow mapping.
   * @param size The side length of the square atlas.
   * @returns The configured RenderTarget.
   */
  private createAtlas(size: number): RenderTarget {
    const gl = this.gl;
    const atlas = new RenderTarget(gl, size, size, { color: null, depth: "texture" });
    // Hardware 2×2 PCF: sampler2DShadow with comparison and linear filtering.
    gl.bindTexture(gl.TEXTURE_2D, atlas.depthTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return atlas;
  }

  /**
   * Cleans up all allocated resources for this pass.
   */
  dispose(): void {
    this.atlas.dispose();
    this.gl.deleteBuffer(this.ubo);
  }

  /** For particles and other instances with any turn: plain and cut out, made when a scene first has them. */
  private readonly full: CasterProgram[] = [];
  private fullCaster(cut: boolean): CasterProgram {
    if (!this.full.length) this.full.push(...[[], ['ALPHA_CUT']].map((extra) => ShadowAtlasPass.casterProgram(this.gl, ['INSTANCED_FULL', ...extra])));
    return this.full[cut ? 1 : 0];
  }

  private readonly modelLight = mat4.create();

  /**
   * Draws the depth map for a single entity from the perspective of a light view.
   * @param entity The scene entity to render.
   * @param lightMatrix The combined light view and projection matrix.
   */
  private drawDepth(entity: SceneEntity, lightMatrix: mat4): void {
    const gl = this.gl;
    const renderer = entity.getBehaviour(RendererBehaviour);
    const shader = renderer?.shader;
    const mesh = renderer?.gpuMesh;
    const count = renderer?.indexCount ?? 0;
    if (!shader || !mesh?.buffers.position || !mesh.buffers.indices || !count) return;
    const { buffers } = mesh;

    const jointTexture = renderer.jointTexture;
    const instances = renderer.instancing;
    const instanceCount = instances && renderer instanceof InstancedMeshRendererBehaviour ? renderer.instancesWithin(this.planes) : instances?.count ?? 0;
    if (instances && !instanceCount && !instances.others?.length) return;
    const cut = buffers.uv ? renderer.alphaCut : null;
    const skinned = !instances && !!jointTexture && !!buffers.joints;
    const own = shader.shadowShader?.begin(mesh, renderer.drawMatrix, lightMatrix, skinned ? jointTexture : null, instances ?? null);
    if (own) {
      this.drawOwn(own, mesh, count, instances ?? null, instanceCount);
      return;
    }
    const caster = instances?.layout === FULL_INSTANCES ? this.fullCaster(!!cut)
      : instances ? (cut ? this.instancedCut : this.instanced)
      : skinned ? (cut ? this.skinnedCut : this.skinned)
      : cut ? this.plainCut : this.plain;
    this.stats.draws++;
    this.stats.triangles += (count / 3) * (instances ? instanceCount : 1);
    gl.useProgram(caster.program);
    mat4.multiply(this.modelLight, lightMatrix, renderer.drawMatrix);
    gl.uniformMatrix4fv(caster.matrix, false, this.modelLight as Float32Array);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.position);
    gl.enableVertexAttribArray(caster.position);
    const layout = buffers.interleaved;
    gl.vertexAttribPointer(caster.position, 3, gl.FLOAT, false, layout?.stride ?? 0, layout?.position ?? 0);
    if (cut && buffers.uv && caster.uv >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv);
      gl.enableVertexAttribArray(caster.uv);
      gl.vertexAttribPointer(caster.uv, 2, gl.FLOAT, false, layout?.stride ?? 0, layout?.uv ?? 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, cut.texture);
      gl.uniform1i(caster.mainTex, 0);
      gl.uniform1f(caster.cutoff, cut.cutoff);
      const { uvScale, uvOffset } = shader.material as Partial<Pick<UnlitMaterial, "uvScale" | "uvOffset">>;
      gl.uniform2f(caster.uvScale, uvScale?.x ?? 1, uvScale?.y ?? 1);
      gl.uniform2f(caster.uvOffset, uvOffset?.x ?? 0, uvOffset?.y ?? 0);
    }
    if (skinned) {
      gl.activeTexture(gl.TEXTURE0 + JOINT_TEXTURE_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, jointTexture);
      gl.uniform1i(caster.jointTexture, JOINT_TEXTURE_UNIT);
      gl.activeTexture(gl.TEXTURE0);
      VertexAttributes.bindSkin(gl, caster.program, buffers);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.indices);
    if (instances) {
      const locations = Instancing.bind(gl, caster.program, instances.buffer, instances.layout);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.indices);
      if (instanceCount) gl.drawElementsInstanced(gl.TRIANGLES, count, mesh.indexType, 0, instanceCount);
      for (const batch of instances.others ?? []) this.drawOther(caster, batch, instances.layout, !!cut);
      Instancing.unbind(gl, locations);
      if (cut && caster.uv >= 0) gl.disableVertexAttribArray(caster.uv);
      return;
    }
    gl.drawElements(gl.TRIANGLES, count, mesh.indexType, 0);
    if (cut && caster.uv >= 0) gl.disableVertexAttribArray(caster.uv);
    if (skinned) ShadowAtlasPass.disableSkinAttributes(gl, caster.program);
  }

  /** Draws with a shader's own shadow shader, in use and with its buffers bound. */
  private drawOwn(own: Shader, mesh: GpuMesh, count: number, instances: InstanceSource | null, instanceCount: number): void {
    const gl = this.gl;
    this.stats.draws++;
    this.stats.triangles += (count / 3) * (instances ? instanceCount : 1);
    if (!instances) gl.drawElements(gl.TRIANGLES, count, mesh.indexType, 0);
    else if (instanceCount) gl.drawElementsInstanced(gl.TRIANGLES, count, mesh.indexType, 0, instanceCount);
    for (const batch of instances?.others ?? []) {
      GpuMesh.drawBatch(gl, own._shaderProgram, batch, instances!.layout, gl.TRIANGLES);
      this.stats.draws++;
      this.stats.triangles += (batch.indexCount / 3) * batch.count;
    }
    mesh.unbind();
  }

  /** Instances of a mesh that is not the renderer's own, with its caster in use and its uniforms set. */
  private drawOther(caster: CasterProgram, { mesh, buffer, count, indexCount }: InstanceBatch, instances: InstanceLayout | undefined, cut: boolean): void {
    const gl = this.gl, { buffers } = mesh, layout = buffers.interleaved;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.position);
    gl.vertexAttribPointer(caster.position, 3, gl.FLOAT, false, layout?.stride ?? 0, layout?.position ?? 0);
    if (cut && caster.uv >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv);
      gl.vertexAttribPointer(caster.uv, 2, gl.FLOAT, false, layout?.stride ?? 0, layout?.uv ?? 0);
    }
    Instancing.bind(gl, caster.program, buffer, instances);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.indices);
    gl.drawElementsInstanced(gl.TRIANGLES, indexCount, mesh.indexType, 0, count);
    this.stats.draws++;
    this.stats.triangles += (indexCount / 3) * count;
  }

  /**
   * Creates a CasterProgram by linking the shadow caster vertex and depth-only fragment shaders.
   * @param gl The WebGL2RenderingContext.
   * @param defines An array of preprocessor defines to pass to the shaders.
   * @returns A configured CasterProgram object.
   */
  private static casterProgram(gl: WebGL2RenderingContext, defines: string[]): CasterProgram {
    let made = ShadowAtlasPass.casters.get(gl);
    if (!made) ShadowAtlasPass.casters.set(gl, (made = new Map()));
    const key = defines.join();
    let caster = made.get(key);
    if (!caster) made.set(key, (caster = ShadowAtlasPass.makeCaster(gl, defines)));
    return caster;
  }

  /** Every pass of a context uses the same programs, which are never deleted: each scene has a pass, and linking is slow. */
  private static readonly casters = new WeakMap<WebGL2RenderingContext, Map<string, CasterProgram>>();

  private static makeCaster(gl: WebGL2RenderingContext, defines: string[]): CasterProgram {
    const program = ShadowAtlasPass.link(
      gl,
      Shader.withDefines(EMBEDDED_SHADERS[ShaderSources.vertex.shadow_caster], defines),
      Shader.withDefines(EMBEDDED_SHADERS[ShaderSources.frag.depth_only], defines),
    );
    return {
      program,
      position: gl.getAttribLocation(program, ShaderUniformsEnum.A_POSITION),
      matrix: gl.getUniformLocation(program, ShaderUniformsEnum.U_MODEL_MATRIX),
      jointTexture: gl.getUniformLocation(program, ShaderUniformsEnum.U_JOINT_TEXTURE),
      uv: gl.getAttribLocation(program, ShaderUniformsEnum.A_UV),
      mainTex: gl.getUniformLocation(program, ShaderUniformsEnum.U_MAIN_TEX),
      cutoff: gl.getUniformLocation(program, 'u_alphaCutoff'),
      uvScale: gl.getUniformLocation(program, ShaderUniformsEnum.U_UV_SCALE),
      uvOffset: gl.getUniformLocation(program, ShaderUniformsEnum.U_UV_OFFSET),
    };
  }

  /**
   * Turns the skin attribute arrays off again, so later programs don't read them.
   * @param gl The WebGL2RenderingContext.
   * @param program The program whose attributes need to be disabled.
   */
  static disableSkinAttributes(gl: WebGL2RenderingContext, program: WebGLProgram): void {
    for (const name of [ShaderUniformsEnum.A_JOINTS, ShaderUniformsEnum.A_WEIGHTS]) {
      const location = ProgramState.of(gl, program).attribute(name);
      if (location >= 0) gl.disableVertexAttribArray(location);
    }
  }

  /**
   * Links the vertex and fragment shaders into a complete WebGLProgram.
   * @param gl The WebGL2RenderingContext.
   * @param vs The vertex shader source code.
   * @param fs The fragment shader source code.
   * @returns The linked WebGLProgram.
   * @throws Error if compilation or linking fails.
   */
  private static link(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`ShadowAtlasPass: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`ShadowAtlasPass: ${gl.getProgramInfoLog(p)}`);
    return p;
  }

  /**
   * Compares two arrays of numbers element by element.
   * @param a The first array-like object.
   * @param b The second array-like object.
   * @returns True if all elements are equal, false otherwise.
   */
  private static equal(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
    for (let i = 0; i < 16; i++) if (a[i] !== b[i]) return false;
    return true;
  }
}

