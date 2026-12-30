import { Scene, Camera } from "../../entities";
import { ClassType } from "../../enums/class-type.enum";
import { JsonSerializedData } from "../../interfaces";
import { ShaderSources } from "../../shaders/shader-sources";
import { CameraUBO } from "../camera-ubo";
import { JsonSerializable } from "../json-serializable";
import { ObjectInstanciator } from "../object-instanciator";
import { NumberRange } from "../range";
import { RendererBehaviour } from "../../behaviours/renderer/renderer-behaviour";
import { DrawableBehaviour } from '../../behaviours/renderer/drawable-behaviour';
import { LightsUBO } from "./lights-ubo";
import { FullscreenProgram } from "./fullscreen-program";
import { GeometryPass, ShadowAtlasPass } from "./pass";
import { SceneUniforms } from "./scene-uniforms";

import { SHADOW_BUDGET, ShadowFilter, ShadowPlanner } from "./shadows";
import { AntiAliasing, CloudQuality, EngineQuality, PostQuality, PipelineQuality, ReflectionQuality, RenderQuality, ShadowMapSize, TerrainQuality } from "./engine-quality";

/**
 * @export { RenderQuality, ShadowMapSize } from "./engine-quality";
 */
export { RenderQuality, ShadowMapSize } from "./engine-quality";
import { PostEffect, RetroEffect } from "./post-effect";
import { IRenderPass, RenderContext } from "./render-pass.interface";
import { RenderTarget, RenderTargetColor } from "./render-target";
import { SceneCopy } from "./scene-copy";
import { Resources } from "../resources/resources";
import { mat4 } from "gl-matrix";
import { Culling } from "./culling";
import { RenderStats } from "./render-stats";
import { ShadowCasters } from "./shadow-casters";
import { Shadows2DPass } from "../../sprites/shadows-2d/shadows-2d-pass";
import { FrameData, FrameDataBuilder } from "./frame-data";
import { Font } from "../../text/font";
import { UiPass } from "../../ui/ui-pass";
import { SkyboxRenderer } from "../../behaviours/renderer/skybox-renderer";
import { SkyboxShader } from "../../shaders/skybox-shader";
import { ActiveProbes } from "../../reflections/active-probes";
import { ProbeRenderer } from "../../reflections/probe-renderer";
import { ReflectionProbe } from "../../reflections/reflection-probe";
import { SunRaysEffect } from "../../sky/sun-rays-effect";
import { UnderwaterEffect } from "../../water/underwater-effect";
import { CloudShadows } from "../../sky/cloud-shadow-map";
import { FogSkies } from "../../sky/fog-sky";
import { SkyReflection } from "../../reflections/sky-reflection";
import { FinalPass } from "../../post-processing/final-pass";
import { OcclusionPass } from "../../post-processing/occlusion-pass";
import { PostLook } from "../../post-processing/post-look";
import { PostTargets } from "../../post-processing/post-targets";
import { PostVolumes } from "../../post-processing/post-volumes";

/** The off-screen targets of one view (the canvas, or one render texture). */
interface ViewTargets {
  scene: RenderTarget;
  /** Colour-only targets the post effects write into, in turn. */
  post: RenderTarget[];
  /** For transparent meshes that read what is behind them; empty until one is drawn. */
  copy: SceneCopy;
  effects: PostTargets;
}

/** Samples per pixel with `AntiAliasing.Msaa`. */
const MSAA_SAMPLES = 4;

/** Key of the canvas view in `_views`. */
const CANVAS_VIEW = "";

/** Key of the view the reflection probes photograph through (no render texture has it). */
const PROBE_VIEW = " probe";

/** How the final copy maps HDR colour to the screen. */
export enum ToneMapping {
  /** Clamp to [0, 1]: looks like an LDR pipeline. */
  None = 0,
  Reinhard = 1,
  /** Filmic curve (Narkowicz's ACES fit). */
  ACES = 2,
}

/** A colour in linear light: red, green, blue and how solid it is, from 0 to 1. */
export type Background = readonly [r: number, g: number, b: number, a: number];

/**
 * What a scene saves about its rendering. GPU objects (targets, textures,
 * shaders) are never saved: they are rebuilt from these settings.
 * @extends JsonSerializable
 */
export class RenderPipelineSettings extends JsonSerializable {
  public shadowsEnabled = true;
  /** How far from the camera the directional light's shadow reaches, in world units. */
  public shadowDistance = new NumberRange(60, 5, 500, 1);
  /** Scene colour in RGBA16F (when the GPU can render to it), so lights can go above 1. */
  public hdr = true;
  public toneMapping = ToneMapping.None;
  public exposure = new NumberRange(1, 0, 8, 0.01);
  /** Colour grading after tone mapping: 1 unchanged, 0 grey, above 1 more vivid. */
  public saturation = new NumberRange(1, 0, 2, 0.01);
  /** Contrast around mid grey after gamma: 1 unchanged. */
  public contrast = new NumberRange(1, 0.5, 2, 0.01);
  /** CRT post effect. */
  public retroEffect = false;

  /**
   * Size of the scene image relative to the canvas: below 1 draws fewer
   * pixels and stretches the result (the cheapest win on phones).
   */
  public renderScale = new NumberRange(1, 0.25, 2, 0.05);
  /** Lowers the render scale (down to half of it) while frames are slower than `targetFrameRate`. */
  public dynamicResolution = false;
  public targetFrameRate = new NumberRange(30, 15, 120, 1);
  public shadowMapSize = ShadowMapSize.Large;
  public shadowFilter = ShadowFilter.Softer;
  /** Spot lights with a shadow per frame (nearest first, at most 10). */
  public maxSpotShadows = new NumberRange(4, 0, SHADOW_BUDGET.spot, 1);
  /** Point lights with a shadow per frame (6 views each, at most 2). */
  public maxPointShadows = new NumberRange(2, 0, SHADOW_BUDGET.point, 1);
  /** Redraw a shadow view only when its light or a caster inside it changed. */
  public cacheShadows = true;
  /**
   * Metres up to which terrains are drawn in full detail: beyond it, no normal
   * maps, triplanar sides or fine rule noise (they fade out over the last 30%).
   */
  public terrainDetailDistance = new NumberRange(EngineQuality.DEFAULT_DETAIL_DISTANCE, 20, 1000, 10);
  /** What reflective surfaces and water show. */
  public reflections: ReflectionQuality = ReflectionQuality.Screen;
  /** How the clouds of skies that give them a volume are drawn. */
  public clouds: CloudQuality = CloudQuality.Volume;
  /** How much of the post-process volumes is drawn. */
  public postEffects: PostQuality = PostQuality.Full;
  /** How the edges of the picture are smoothed. */
  public antiAliasing: AntiAliasing = AntiAliasing.None;

  constructor() {
    super("RenderPipelineSettings");
  }

  /**
   * Sets the performance settings to a preset (`QUALITY_PRESETS`; colour
   * settings untouched) and returns the preset's terrain part, which lives on
   * the terrains' behaviours: `Scene.applyQuality` applies both.
   * @param quality The desired RenderQuality preset.
   * @returns {TerrainQuality} The terrain quality settings from the preset.
   */
  public applyQuality(quality: RenderQuality): TerrainQuality {
    const preset = EngineQuality.preset(quality);
    this.applyPipelineQuality(preset.pipeline);
    return { ...preset.terrain };
  }

  /** Sets the pipeline's part of a preset. */
  public applyPipelineQuality(p: PipelineQuality): void {
    this.renderScale.value = p.renderScale;
    this.dynamicResolution = p.dynamicResolution;
    this.shadowsEnabled = p.shadowsEnabled;
    this.shadowDistance.value = p.shadowDistance;
    this.shadowMapSize = p.shadowMapSize;
    this.shadowFilter = p.shadowFilter;
    this.maxSpotShadows.value = p.maxSpotShadows;
    this.maxPointShadows.value = p.maxPointShadows;
    this.terrainDetailDistance.value = p.terrainDetailDistance;
    this.reflections = p.reflections;
    this.clouds = p.clouds;
    this.postEffects = p.postEffects;
    this.cacheShadows = true;
  }

  /** The pipeline's part of a preset as these settings have it now. */
  public pipelineQuality(): PipelineQuality {
    return {
      renderScale: this.renderScale.value,
      dynamicResolution: this.dynamicResolution,
      shadowsEnabled: this.shadowsEnabled,
      shadowDistance: this.shadowDistance.value,
      shadowMapSize: this.shadowMapSize,
      shadowFilter: this.shadowFilter,
      maxSpotShadows: this.maxSpotShadows.value,
      maxPointShadows: this.maxPointShadows.value,
      terrainDetailDistance: this.terrainDetailDistance.value,
      reflections: this.reflections,
      clouds: this.clouds,
      postEffects: this.postEffects,
    };
  }

  /**
   * A guess at the right preset for this device: Low on phones and tablets,
   * High elsewhere. With `gl`, a mobile GPU (Mali, Adreno, PowerVR, Apple,
   * Xclipse) also counts, so a phone browser showing the desktop site is
   * still caught.
   * @param gl Optional WebGL2RenderingContext for hardware detection.
   * @returns {RenderQuality} The suggested quality preset.
   */
  public static suggestedQuality(gl?: WebGL2RenderingContext): RenderQuality {
    if (typeof navigator === "undefined") return RenderQuality.High;
    const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
    const mobileUa = nav.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent);
    const touchOnly = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches
      && !matchMedia("(any-pointer: fine)").matches;
    return mobileUa || touchOnly || RenderPipelineSettings.isMobileGpu(gl) ? RenderQuality.Low : RenderQuality.High;
  }

  /** True when the GPU's name is one of the phone and tablet GPU families. */
  public static isMobileGpu(gl?: WebGL2RenderingContext): boolean {
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
    return /Mali|Adreno|PowerVR|Apple GPU|Xclipse|Immortalis|Maleoon|VideoCore/i.test(renderer);
  }

  public override toJsonObject(): JsonSerializedData {
    return this.serializeAutomatically();
  }

  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.deserializeAutomatically(jsonObject);
    // Scenes keep the limits of the engine they were saved with.
    this.maxSpotShadows.max = SHADOW_BUDGET.spot;
    this.maxPointShadows.max = SHADOW_BUDGET.point;
  }
}

/**
 * Forward render pipeline. Each frame:
 * 1. shadow map (its own depth target),
 * 2. the scene into an off-screen target (colour + depth), cleared with the
 *    host's clear colour, then any passes added with `addPass`,
 * 3. the post effects, each reading the previous result (ping-pong),
 * 4. a tone-mapped copy to the canvas, depth included, so the host can keep
 *    drawing on top (editor grid, gizmos) with correct occlusion.
 * @extends JsonSerializable
 */
export class RenderPipeline extends JsonSerializable {
  /** What the last frame drew, by kind. */
  public readonly stats = new RenderStats();
  /** The interface drawn over the picture. */
  public readonly ui = new UiPass();
  /**
   * Creates a new instance of the RenderPipeline.
   * @returns {RenderPipeline} A new RenderPipeline instance.
   */
  static instanciate() {
    return new RenderPipeline();
  }

  public settings = new RenderPipelineSettings();

  protected _gl!: WebGL2RenderingContext;
  protected ubo!: CameraUBO;
  protected lightsUbo: LightsUBO | null = null;
  protected scene!: Scene;
  protected _shadowmapPass!: ShadowAtlasPass;
  /** The occlusion mask of 2D shadows (sprites, tiles and shapes that cast them). */
  protected _shadows2D: Shadows2DPass | null = null;
  protected _geometryPass!: GeometryPass;
  /** Targets per view: the canvas (`CANVAS_VIEW`) and each render texture. */
  protected _views = new Map<string, ViewTargets>();
  protected _copy: FullscreenProgram | null = null;
  private _final: FinalPass | null = null;
  private _occlusion: OcclusionPass | null = null;
  private readonly _sky = new SkyReflection();
  private readonly _probes = new ProbeRenderer();
  private _reflectionProbes: ReflectionProbe[] = [];
  private _passes: IRenderPass[] = [];
  private _retro = new RetroEffect();
  /** First of the effects while the camera is under water. */
  private readonly _underwater = new UnderwaterEffect();
  /** Drawn first while the sun is in front of the main camera, in skies that have rays. */
  private readonly _sunRays = new SunRaysEffect();
  /** Post effects in order; disabled ones are skipped. */
  public readonly effects: PostEffect[] = [this._retro];
  /** What shows where nothing is drawn (`Engine.render`). Null: the colour of the last `gl.clearColor`, slow to ask for. */
  public background: Background | null = null;
  private _startTime = performance.now();
  /** Dynamic resolution: the factor applied on top of `settings.renderScale`. */
  private _dynamicFactor = 1;
  private _lastFrame = 0;
  private _frameTimes: number[] = [];
  private _lastAdjust = 0;

  /**
   * Creates an instance of the RenderPipeline.
   * @param name The name of the pipeline.
   */
  constructor(public override name: string = "Render Pipeline") {
    super("RenderPipeline");
    this._serializationIgnoreKeys.push(
      'background', 'stats', 'ui', '_sky', '_probes', '_reflectionProbes',
      "_gl", "ubo", "lightsUbo", "scene", "_shadowmapPass", "_geometryPass", "_views", "_copy", "_final", "_occlusion",
      "_passes", "_retro", "_underwater", "_sunRays", "effects", "_startTime", "_dynamicFactor", "_lastFrame", "_frameTimes", "_lastAdjust",
    );
  }

  /**
   * Gets the shadow map pass responsible for rendering shadow atlases.
   * @returns {ShadowAtlasPass} The shadow map pass.
   */
  public get shadowMap(): ShadowAtlasPass {
    return this._shadowmapPass;
  }

  /** @deprecated Use `EngineQuality.host.renderScale`. */
  public static get hostScale(): number { return EngineQuality.host.renderScale ?? 1; }
  /** @deprecated Use `EngineQuality.host.renderScale`. */
  public static set hostScale(value: number) { EngineQuality.host.renderScale = value === 1 ? undefined : value; }
  /** @deprecated Use `EngineQuality.host.dynamicResolution`. */
  public static get hostDynamicResolution(): boolean | null { return EngineQuality.host.dynamicResolution ?? null; }
  /** @deprecated Use `EngineQuality.host.dynamicResolution`. */
  public static set hostDynamicResolution(value: boolean | null) { EngineQuality.host.dynamicResolution = value ?? undefined; }

  /**
   * Gets the dynamic resolution setting, factoring in host settings.
   * @returns {boolean} True if dynamic resolution is active.
   */
  private get dynamicResolution(): boolean {
    return EngineQuality.pick(this.settings.dynamicResolution, "dynamicResolution");
  }

  /**
   * The scale the canvas view is drawn at now (render scale ⊕ host × dynamic resolution).
   * @returns {number} The current effective render scale.
   */
  public get currentRenderScale(): number {
    const base = EngineQuality.scale(this.settings.renderScale.value, "renderScale");
    return this.dynamicResolution ? base * this._dynamicFactor : base;
  }

  /**
   * Gets the off-screen target the scene is drawn into (colour + depth textures).
   * @returns {RenderTarget | null} The scene target for the canvas view, or null if not initialized.
   */
  public get sceneTarget(): RenderTarget | null {
    return this._views.get(CANVAS_VIEW)?.scene ?? null;
  }

  /**
   * Sets the WebGL2 rendering context, initializing all necessary GPU resources.
   * @param gl The WebGL2RenderingContext.
   */
  public setGlRenderingContext(gl: WebGL2RenderingContext): void {
    this._gl = gl;
    this.ubo?.dispose();
    this.ubo = new CameraUBO(gl);
    this.lightsUbo?.dispose();
    this.lightsUbo = new LightsUBO(gl);
    this._shadowmapPass?.dispose();
    this._shadowmapPass = new ShadowAtlasPass(gl);
    this._shadows2D?.destroy();
    this._shadows2D = new Shadows2DPass(gl);
    this._geometryPass ??= new GeometryPass(gl);
    this._geometryPass.setGl(gl);
    this.applySettings();

    this.disposeTargets();
    this._sky.setGl(gl);
    this._probes.setGl(gl);
    this._copy?.dispose();
    this._copy = new FullscreenProgram(gl, ShaderSources.frag.copy_with_depth);
    this._final?.dispose();
    this._final = new FinalPass(gl);
    this._occlusion?.dispose();
    this._occlusion = new OcclusionPass(gl);
    for (const pass of this._passes) pass.initialize(gl);
  }

  /**
   * Initializes the pipeline with a specific scene.
   * @param scene The scene object to render.
   */
  public initialize(scene: Scene) {
    this.scene = scene;
  }

  /**
   * Adds a rendering pass that executes after the scene geometry is drawn into the scene target.
   * @param pass The IRenderPass to add.
   */
  public addPass(pass: IRenderPass): void {
    if (this._gl) pass.initialize(this._gl);
    this._passes.push(pass);
  }

  /**
   * Draws the current frame. It renders texture cameras first, then the main camera to the canvas.
   */
  public draw(): void {
    const gl = this._gl;
    const main = Camera.mainCamera;
    if (!this.scene || !gl || !main || !this._copy) return;

    // The host cleared the canvas with its colour; the scene targets use the same.
    const clearColor = Float32Array.from(this.background ?? (gl.getParameter(gl.COLOR_CLEAR_VALUE) as Float32Array));
    const now = performance.now();
    const time = (now - this._startTime) / 1000;
    EngineQuality.current = this.settings;
    this.applySettings();
    this.adjustResolution(now);
    this._shadowmapPass.resetStats();
    this.stats.reset();
    Font.beginFrame();

    this._reflectionProbes = ProbeRenderer.of(this.scene);

    const resources = Resources.for(gl);
    for (const camera of this.textureCameras(main)) {
      const texture = resources.getRenderTexture(camera.targetTexture);
      const width = Math.max(1, camera.targetWidth | 0);
      const height = Math.max(1, camera.targetHeight | 0);
      camera.aspectRatio = width / height;
      camera.refreshMatrices();
      // Shaders and renderers read the camera from Camera.mainCamera.
      Camera.setMainCamera(camera);
      try {
        const output = texture.beginWrite(width, height);
        this.renderView(camera, texture.textureUri!, width, height, clearColor, time, output);
        texture.endWrite();
      } finally {
        Camera.setMainCamera(main);
      }
    }

    const scale = this.currentRenderScale;
    this.renderView(main, CANVAS_VIEW, gl.drawingBufferWidth * scale, gl.drawingBufferHeight * scale, clearColor, time, null);
    this.updateProbes(main, clearColor, time, now);
    this.ui.render(gl, this.scene, this.stats);
  }

  /** The next step of the reflection probes' photographs, after the views: they leave the meshes' levels of detail as a probe needs them. */
  private updateProbes(main: Camera, clearColor: Float32Array, time: number, now: number): void {
    if (EngineQuality.reflections < ReflectionQuality.Probes) return;
    const gl = this._gl, planes = new Float32Array(24);
    Culling.frustumPlanes(mat4.multiply(mat4.create(), main.projectionMatrix, main.viewMatrix), planes);
    const drew = this._probes.step(this.scene, this._reflectionProbes, now, planes, (camera, size, ownShadows) => {
      const view = this.ensureView(PROBE_VIEW, size, size);
      Camera.setMainCamera(camera);
      try {
        this.drawScene(camera, view, clearColor, time, { ownShadows });
      } finally {
        Camera.setMainCamera(main);
      }
      return view.scene;
    });
    if (!drew) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  }

  /**
   * Dynamic resolution: once a second, compares the average frame time with
   * the target and moves the factor down (by 0.1, to 0.5) or back up (by 0.05).
   * Gaps over 250 ms (hidden tab, breakpoint) are ignored.
   * @param now The current time in milliseconds.
   */
  private adjustResolution(now: number): void {
    const dt = this._lastFrame ? now - this._lastFrame : 0;
    this._lastFrame = now;
    if (!this.dynamicResolution) {
      this._dynamicFactor = 1;
      this._frameTimes.length = 0;
      return;
    }
    if (dt > 0 && dt < 250) this._frameTimes.push(dt);
    if (now - this._lastAdjust < 1000 || this._frameTimes.length < 10) return;
    const average = this._frameTimes.reduce((a, b) => a + b, 0) / this._frameTimes.length;
    this._frameTimes.length = 0;
    this._lastAdjust = now;
    const budget = 1000 / Math.max(1, this.settings.targetFrameRate.value);
    if (average > budget * 1.1) this._dynamicFactor = Math.max(0.5, this._dynamicFactor - 0.1);
    else if (average < budget * 0.8) this._dynamicFactor = Math.min(1, this._dynamicFactor + 0.05);
  }

  /**
   * The active cameras of the scene that draw into a texture, main camera excluded.
   * @param main The main camera.
   * @returns {Camera[]} An array of texture cameras.
   */
  private textureCameras(main: Camera): Camera[] {
    return this.scene.objects.filter(
      (o): o is Camera => o instanceof Camera && o !== main && o.active && !!o.targetTexture,
    );
  }

  /**
   * One view: shadows, the scene into the view's target, passes, post effects
   * and the tone-mapped copy into `output` (null = the canvas).
   * @param camera The camera for this view.
   * @param key The unique key for this view.
   * @param width The width of the view target.
   * @param height The height of the view target.
   * @param clearColor The color used to clear the target.
   * @param time The current time in seconds.
   * @param output The target to copy the final result to (null for canvas).
   */
  private renderView(
    camera: Camera,
    key: string,
    width: number,
    height: number,
    clearColor: Float32Array,
    time: number,
    output: RenderTarget | null,
  ): void {
    const view = this.ensureView(key, width, height, this.antiAliasing === AntiAliasing.Msaa ? MSAA_SAMPLES : 0), target = view.scene;
    // Where the volumes and the camera are now, before the view is drawn.
    this.updateMatrices();
    const look = this.postQuality > PostQuality.Off && camera.postProcessing ? PostVolumes.lookFor(this.scene, camera) : null;
    const ctx = this.drawScene(camera, view, clearColor, time, null, look);

    // Post effects ping-pong between two colour targets; the depth stays in
    // the scene target for the final copy.
    let source = target;
    const effects = this.effects.filter((e) => e.enabled);
    if (this._underwater.find(this.scene, camera)) effects.unshift(this._underwater);
    else if (!output && this.findSunRays(ctx.frame, camera)) effects.unshift(this._sunRays);
    if (effects.length) this.withFullscreenState(() => {
      for (const effect of effects) {
        const destination = this.postTarget(view, source === view.post[0] ? 1 : 0);
        effect.render({ ...ctx, depth: target.depthTexture, source, target: destination });
        source = destination;
      }
    });

    if (!this.finish(camera, look, view, source, output, time)) this.copyTo(output, source, target);
  }

  /** The colour a camera's view is cleared to: its own background (sRGB, made linear like the scene), or the canvas's. */
  static clearFor(camera: Camera, canvasClear: Float32Array): Float32Array {
    const bg = camera.background;
    if (!bg) return canvasClear;
    return Float32Array.of(Math.pow(bg[0], 2.2), Math.pow(bg[1], 2.2), Math.pow(bg[2], 2.2), bg[3]);
  }

  /**
   * The scene into a view's target: shadows, meshes and the added passes.
   * @param probe For a reflection probe: only what they see, with no passes nor
   * reflections of probes; `ownShadows` draws the shadows around it, else the
   * last view's are used. Its draws count as `reflections`.
   */
  private drawScene(
    camera: Camera, view: ViewTargets, canvasClear: Float32Array, time: number, probe: { ownShadows: boolean } | null = null, look: PostLook | null = null,
  ): RenderContext {
    const gl = this._gl;
    const clearColor = RenderPipeline.clearFor(camera, canvasClear);
    const target = view.scene;
    // Culling reads world bounds.
    if (probe) this.updateMatrices();
    const frame = FrameDataBuilder.build(this.scene, camera, time, true, !!probe);
    ActiveProbes.use(probe || EngineQuality.reflections < ReflectionQuality.Probes ? [] : this._reflectionProbes);
    const ctx: RenderContext = { gl, frame, target, sceneCopy: view.copy };
    if (look && look.occlusion.intensity > 0 && this.postQuality >= PostQuality.Light) ctx.afterSolid = () => this.shadeCorners(look, camera, view);

    const shadows = probe && !probe.ownShadows ? null : this.drawShadows(frame, camera);
    for (const list of [frame.opaque, frame.transparent, frame.skybox]) this.stats.addEntities(list, probe ? 'reflections' : undefined);
    this._shadowmapPass.bindAtlas();
    this.updateFog(frame, camera);
    if (!probe) this.updateClouds(frame, time);
    const skyLight = this.updateSky(frame, clearColor);
    ctx.skyLight = skyLight;

    // Reflection probes keep the mask of the camera they are drawn for.
    if (!probe) this._shadows2D?.render(this.scene.objects, frame.lights, camera);
    this.ubo.update(camera.viewMatrix, camera.projectionMatrix);
    if (shadows) this.lightsUbo!.update(frame.lights, shadows.slotOf, skyLight);
    target.bind();
    target.clear(clearColor);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    // The lights' own glint is the sun in what reflects: with its disc in the photographs there would be two.
    const sky = probe ? frame.skybox[0]?.getBehaviour(RendererBehaviour)?.shader : null;
    if (sky instanceof SkyboxShader) sky.withoutSunDisc = true;
    try {
      SceneUniforms.during(() => this._geometryPass.execute(this.scene, ctx));
    } finally {
      if (sky instanceof SkyboxShader) sky.withoutSunDisc = false;
    }
    if (!probe) for (const pass of this._passes) pass.execute(this.scene, ctx);
    target.resolve();
    return ctx;
  }

  /** Brings every entity's matrices up to date. */
  private updateMatrices(): void {
    for (const o of this.scene.objects) if (!o.transform.parent) o.transform.updateMatrices();
  }

  /** The contact shadows, over what is solid. */
  private shadeCorners(look: PostLook, camera: Camera, view: ViewTargets): void {
    this.withFullscreenState(() => this._occlusion?.render(view.scene, look.occlusion, camera, this.scene.sceneFog, view.effects, this.postQuality));
  }

  private get postQuality(): PostQuality {
    return EngineQuality.pick(this.settings.postEffects, "postEffects");
  }

  private get antiAliasing(): AntiAliasing {
    return EngineQuality.pick(this.settings.antiAliasing, "antiAliasing");
  }

  /** Draws the shadow maps a view needs, and tells where each light's are. */
  private drawShadows(frame: FrameData, camera: Camera): ReturnType<typeof ShadowPlanner.plan> {
    // The atlas is shared, so each view redraws it around its own camera.
    const shadows = ShadowPlanner.plan(frame.lights, camera.transform.worldPosition, {
      directionalDistance: EngineQuality.scale(this.settings.shadowDistance.value, "shadowDistance"),
      atlasSize: EngineQuality.pick(this.settings.shadowMapSize, "shadowMapSize"),
      budget: {
        spot: EngineQuality.pick(this.settings.maxSpotShadows.value, "maxSpotShadows"),
        point: EngineQuality.pick(this.settings.maxPointShadows.value, "maxPointShadows"),
      },
    });
    const views = this._shadowmapPass.enabled ? shadows.views : [], index = this.scene.spatialIndex;
    if (index.enabled) frame.shadowCasters = ShadowCasters.among(index.queryLights(views));
    const casters = ShadowCasters.reaching(frame.shadowCasters, views, camera.transform.worldPosition);
    for (const entity of new Set([...frame.opaque, ...frame.transparent, ...casters])) {
      entity.getBehaviour(DrawableBehaviour)?.beforeRender();
    }
    const { draws, triangles } = this._shadowmapPass.stats;
    this._shadowmapPass.render(shadows, casters);
    this.stats.add('shadows', this._shadowmapPass.stats.draws - draws, this._shadowmapPass.stats.triangles - triangles);
    return shadows;
  }

  /**
   * Resizes all targets and passes within the pipeline based on new dimensions.
   * @param width The new width.
   * @param height The new height.
   */
  public resize(width: number, height: number): void {
    const scale = this.currentRenderScale;
    width = Math.max(1, Math.floor(width * scale));
    height = Math.max(1, Math.floor(height * scale));
    const canvas = this._views.get(CANVAS_VIEW);
    canvas?.scene.resize(width, height);
    for (const t of canvas?.post ?? []) t.resize(width, height);
    for (const pass of this._passes) pass.resize(width, height);
  }

  /**
   * Cleans up all GPU resources associated with the pipeline.
   */
  public destroy(): void {
    this.disposeTargets();
    this._sky.dispose();
    this._probes.dispose();
    this._copy?.dispose();
    this._final?.dispose();
    this._occlusion?.dispose();
    this.ubo?.dispose();
    this.lightsUbo?.dispose();
    for (const effect of this.effects) effect.dispose();
    this._underwater.dispose();
    this._sunRays.dispose();
    this._shadowmapPass?.dispose();
    this._shadows2D?.destroy();
    for (const pass of this._passes) pass.cleanup();
    this._copy = null;
  }

  /**
   * The final copy with the look of the camera's volumes and smoothed edges.
   * False when it has neither: the plain copy does.
   */
  private finish(camera: Camera, look: PostLook | null, view: ViewTargets, color: RenderTarget, output: RenderTarget | null, time: number): boolean {
    const gl = this._gl, quality = this.postQuality, antiAliasing = this.antiAliasing;
    if (!this._final || (!look && antiAliasing !== AntiAliasing.Fxaa)) return false;
    const { toneMapping, exposure, saturation, contrast } = this.settings;
    this.withFullscreenState(() => this._final!.render({
      color, camera, depth: view.scene.depthTexture, look, quality, antiAliasing, time, targets: view.effects,
      tone: { toneMapping, exposure: exposure.value, saturation: saturation.value, contrast: contrast.value },
      stretch: (output?.width ?? gl.drawingBufferWidth) / color.width,
      bindOutput: () => this.bindOutput(output),
    }));
    return true;
  }

  /** The canvas, or a camera's texture, ready to be drawn into. */
  private bindOutput(output: RenderTarget | null): void {
    const gl = this._gl;
    if (output) return output.bind();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  }

  /**
   * Writes `color`'s colour (tone mapped) and `depth`'s depth into `output`,
   * or into the canvas when it is null. Render textures have no depth, so
   * only the colour lands there.
   * @param output The target to write the final result to (null for canvas).
   * @param color The color render target.
   * @param depth The depth render target.
   */
  private copyTo(output: RenderTarget | null, color: RenderTarget, depth: RenderTarget): void {
    const gl = this._gl;
    this.bindOutput(output);
    this.withFullscreenState(() => {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.ALWAYS);
      gl.depthMask(true);
      const copy = this._copy!;
      copy.use();
      copy.bindTexture("u_color", color.colorTexture, 0);
      copy.bindTexture("u_depth", depth.depthTexture, 1);
      gl.uniform1i(copy.uniform("u_toneMapping"), this.settings.toneMapping);
      gl.uniform1f(copy.uniform("u_exposure"), this.settings.exposure.value);
      gl.uniform1f(copy.uniform("u_saturation"), this.settings.saturation.value);
      gl.uniform1f(copy.uniform("u_contrast"), this.settings.contrast.value);
      copy.draw();
      gl.depthFunc(gl.LESS);
    });
  }

  /**
   * Runs full-screen draws with blending, culling and depth testing off, then
   * restores them. Passes leave state behind (the shadow pass culls front
   * faces, which would cull the full-screen triangle).
   * @param draw The function containing the full-screen drawing logic.
   */
  private withFullscreenState(draw: () => void): void {
    const gl = this._gl;
    const blend = gl.isEnabled(gl.BLEND);
    const cull = gl.isEnabled(gl.CULL_FACE);
    const depthTest = gl.isEnabled(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    draw();
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    if (blend) gl.enable(gl.BLEND);
    if (cull) gl.enable(gl.CULL_FACE);
    if (depthTest) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
  }

  /**
   * Determines the appropriate color format for the render target based on HDR settings and GPU support.
   * @returns {RenderTargetColor} The color format string.
   */
  private colorFormat(): RenderTargetColor {
    return this.settings.hdr && RenderTarget.supportsFloatColor(this._gl) ? "rgba16f" : "rgba8";
  }

  /**
   * Retrieves or creates the necessary targets for a specific view key at the current size and format.
   * @param key The view key.
   * @param width The desired width.
   * @param height The desired height.
   * @param asked Samples per pixel, for smooth edges.
   * @returns {ViewTargets} The targets for the view.
   */
  private ensureView(key: string, width: number, height: number, asked = 0): ViewTargets {
    let view = this._views.get(key);
    const color = this.colorFormat(), samples = RenderTarget.samplesFor(this._gl, color, asked);
    if (view && (view.scene.color !== color || view.scene.samples !== samples)) {
      this.disposeView(view);
      view = undefined;
    }
    if (!view) {
      view = {
        scene: new RenderTarget(this._gl, width, height, { color, depth: "texture", samples }),
        post: [],
        copy: new SceneCopy(this._gl),
        effects: new PostTargets(this._gl),
      };
      this._views.set(key, view);
    }
    view.scene.resize(width, height);
    return view;
  }

  /** Gives the fog the sky it takes its colour from, and the scene the shadow of its clouds. */
  private updateFog(frame: FrameData, camera: Camera): void {
    const { sceneFog: fog } = this.scene, renderer = frame.skybox[0]?.getBehaviour(RendererBehaviour);
    const sky = renderer instanceof SkyboxRenderer ? renderer : null, pictures = sky?.bindFogSky() ?? null;
    FogSkies.set(fog, fog.enabled && fog.colorFromSky ? pictures : null);
    CloudShadows.set(fog, pictures && sky!.drawCloudShadow(camera.transform.worldPosition));
  }

  private findSunRays(frame: FrameData, camera: Camera): boolean {
    const sky = frame.skybox[0]?.getBehaviour(RendererBehaviour)?.shader;
    return this._sunRays.find(sky instanceof SkyboxShader ? sky.sunRays : null, camera);
  }

  /** The next strip of the sky's clouds, around the main camera. */
  private updateClouds(frame: FrameData, time: number): void {
    const renderer = frame.skybox[0]?.getBehaviour(RendererBehaviour), eye = Camera.mainCamera?.transform.worldPosition;
    if (eye && renderer instanceof SkyboxRenderer) renderer.drawCloudVolume(eye, time);
  }

  /** Keeps the sky's cubemap up to date while something uses it. Returns the light the sky gives the scene, if it does. */
  private updateSky(frame: FrameData, background: Float32Array): Float32Array | null {
    const renderer = frame.skybox[0]?.getBehaviour(RendererBehaviour) ?? undefined;
    const sky = renderer instanceof SkyboxRenderer && renderer.lightsScene ? renderer : null;
    if (!sky && !frame.reflectsSky) return null;
    const draws = this._sky.update(renderer, background, performance.now());
    this.stats.add('reflections', draws, draws);
    const light = sky && this._sky.light;
    return light ? light.map((v) => v * sky.lightIntensity.value) : null;
  }

  /**
   * Gets or creates the post-effect target for a specific view and effect index.
   * @param view The view targets.
   * @param i The index of the post target (0 or 1).
   * @returns {RenderTarget} The post target.
   */
  private postTarget(view: ViewTargets, i: number): RenderTarget {
    const like = view.scene;
    let t = view.post[i];
    if (!t || t.color !== like.color) {
      t?.dispose();
      t = view.post[i] = new RenderTarget(this._gl, like.width, like.height, { color: like.color, depth: null });
    }
    t.resize(like.width, like.height);
    return t;
  }

  /**
   * Disposes of all targets associated with a specific view.
   * @param view The view targets to dispose.
   */
  private disposeView(view: ViewTargets): void {
    view.scene.dispose();
    view.copy.dispose();
    view.effects.dispose();
    for (const t of view.post) t.dispose();
  }

  /**
   * Disposes of all views currently managed by the pipeline.
   */
  private disposeTargets(): void {
    for (const view of this._views.values()) this.disposeView(view);
    this._views.clear();
  }

  /**
   * Applies the current settings from `this.settings` to the pipeline components.
   */
  private applySettings(): void {
    if (!this._shadowmapPass) return;
    this._shadowmapPass.enabled = EngineQuality.pick(this.settings.shadowsEnabled, "shadows");
    this._shadowmapPass.filter = EngineQuality.pick(this.settings.shadowFilter, "shadowFilter");
    this._shadowmapPass.cacheViews = this.settings.cacheShadows;
    this._retro.enabled = this.settings.retroEffect;
  }

  /**
   * Loads the pipeline state from a JSON object.
   * @param jsonObject The serialized data containing pipeline information.
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    if (jsonObject["settings"]) this.settings.fromJson(jsonObject["settings"]);
    this.applySettings();
  }

  /**
   * Serializes the pipeline state into a JSON object.
   * @returns {JsonSerializedData} The serialized pipeline state.
   */
  public override toJsonObject(): JsonSerializedData {
    return { ...this.getBaseJsonInfo(), settings: this.settings.toJsonObject() };
  }
}

ObjectInstanciator.addDependency("RenderPipeline", RenderPipeline.instanciate, {
  name: "RenderPipeline",
  type: ClassType.RenderBehaviour,
  path: "Renderers/RenderPipeline",
  description: "Forward render pipeline: shadow map, scene into an off-screen target, copy to the canvas.",
});