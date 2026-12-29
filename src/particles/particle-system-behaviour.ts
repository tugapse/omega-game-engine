// Many small things that are born, move and die: smoke, sparks, rain, coins.
// Each is an image that faces the camera or a 3D model; the rest is the same.
import { GpuMesh } from '../core/render/gpu-mesh';
import { mat4, vec3 } from 'gl-matrix';
import type { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import { MeshRendererBehaviour } from '../behaviours/renderer/mesh-renderer-behaviour';
import { Mesh } from '../core/mesh';
import { PhysicsWorld } from '../physics/physics-world';
import { Culling } from '../core/render/culling';
import { EngineQuality } from '../core/render/engine-quality';
import { FULL_INSTANCES, InstanceSource } from '../core/render/instancing';
import { Resources } from '../core/resources/resources';
import { SavedFields } from '../core/saved-fields';
import { Signal } from '../core/signal';
import { RenderLayer } from '../enums';
import { BlendingDestinationFactor, BlendingSourceFactor } from '../enums/gl/blend.enum';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { LitMaterial } from '../materials/lit-material';
import { UnlitMaterial } from '../materials/unlit-material';
import { CubePrimitive } from '../primitives/cube-primitive';
import { LitShader } from '../shaders/lit-shader';
import { Shader } from '../shaders/shader';
import { SortingLayers } from '../sprites/sorting-layers';
import { SpriteMesh } from '../sprites/sprite-mesh';
import { Texture } from '../textures/texture';
import { ParticleRay } from './particle-collision';
import { ParticleInstances, ParticleStretch } from './particle-instances';
import { ParticleSettings, ParticleDefaults, ParticleSpace } from './particle-settings';
import { ParticleShader } from './particle-shader';
import { ParticleEmitOptions, ParticleSimulation } from './particle-simulation';
import { ParticleSorter } from './particle-sorter';
import { PARTICLE_STEP } from './particle-step';
import { ParticleReceiver, ParticleSubEmitters } from './particle-sub-emitters';
import { ParticleTrailLook } from './particle-trail-look';
import { ParticleVariant, ParticleVariants } from './particle-variants';
import { defineInspector } from '../core/inspector/inspector-spec';

/** What each particle is. */
export enum ParticleKind {
  /** An image that faces the camera. */
  Image = 0,
  /** A 3D model, with a material. */
  Model = 1,
}

/** How images mix with what is behind them. */
export enum ParticleBlending {
  /** They cover it, by their opacity: smoke. */
  Alpha = 0,
  /** They add light to it: fire, sparks. */
  Additive = 1,
}

/** Which way images face. */
export enum ParticleFacing {
  Camera = 0,
  /** The camera, with their top the way they go, and longer the faster they are (`stretch`): sparks, rain. */
  Motion = 1,
  /** Up, lying flat: rings on the ground. */
  Ground = 2,
  /** The camera, but always upright: flames, grass. */
  Upright = 3,
}

/** Which images are drawn over which, when they cover what is behind them. */
export enum ParticleSorting {
  /** The nearest over the others. */
  Distance = 0,
  /** The last born over the others: for 2D, where they are all as far. */
  NewestOnTop = 1,
  OldestOnTop = 2,
}

const SETTINGS = [
  'duration', 'loop', 'prewarm', 'delay', 'maxParticles', 'space', 'seed',
  'emission', 'shape', 'forces', 'sizeOverLife', 'colorOverLife', 'noise', 'frames', 'collision', 'trails', 'subEmitters',
] as const satisfies readonly (keyof ParticleSettings)[];
const OWN = ['playOnStart', 'speed', 'destroyWhenFinished', 'textureUri', 'brightness', 'scale', 'sortingLayer', 'orderInLayer',
  'facing', 'stretch', 'sorting', 'softness', 'lit', 'foggy', 'followsMotion', 'variants'] as const;

/** Finds the scene's colliders, and not its sensors. */
const COLLIDERS: ParticleRay = (from, way, most) => PhysicsWorld.main?.raycast(from, way, most, true, null, false) ?? null;
const least = vec3.create(), most = vec3.create();
const IDENTITY = mat4.create(), eyeInside = vec3.create(), toInside = mat4.create();

export class ParticleSystemBehaviour extends MeshRendererBehaviour implements ParticleSettings, ParticleReceiver {
  /** Its sorting layer says when it is drawn. */
  static readonly inspector = defineInspector<ParticleSystemBehaviour>({ namespace: 'renderer', fields: { sortOrder: { hidden: true } } });

  static override instanciate(gl: WebGL2RenderingContext): ParticleSystemBehaviour {
    return new ParticleSystemBehaviour(gl);
  }

  protected override _className = 'ParticleSystemBehaviour';

  duration!: ParticleSettings['duration'];
  loop!: ParticleSettings['loop'];
  prewarm!: ParticleSettings['prewarm'];
  delay!: ParticleSettings['delay'];
  maxParticles!: ParticleSettings['maxParticles'];
  space!: ParticleSettings['space'];
  seed!: ParticleSettings['seed'];
  start!: ParticleSettings['start'];
  emission!: ParticleSettings['emission'];
  shape!: ParticleSettings['shape'];
  forces!: ParticleSettings['forces'];
  sizeOverLife!: ParticleSettings['sizeOverLife'];
  colorOverLife!: ParticleSettings['colorOverLife'];
  noise!: ParticleSettings['noise'];
  frames!: ParticleSettings['frames'];
  collision!: ParticleSettings['collision'];
  trails!: ParticleSettings['trails'];
  subEmitters!: ParticleSettings['subEmitters'];

  /** Starts with the game; otherwise when `play` is called. */
  playOnStart = true;
  /** How fast its time goes. */
  speed = 1;
  /** Takes its entity out of the scene when it ends: for effects put in and forgotten. */
  destroyWhenFinished = false;
  /** The image of each particle. Empty: a soft round dot. */
  textureUri = '';
  /** How bright the images are: above 1 they glow, with bloom. */
  brightness = 1;
  /** Times the size of each particle, along each axis. */
  scale = { x: 1, y: 1, z: 1 };
  sortingLayer: string = SortingLayers.DEFAULT;
  orderInLayer = 0;
  /** Which way images face. */
  facing = ParticleFacing.Camera;
  /** With `ParticleFacing.Motion`: how much longer (m) for each metre a second. */
  stretch = 0.05;
  /** Which images are over which. */
  sorting = ParticleSorting.Distance;
  /** Images fade over this distance (m) into what is behind them, in place of being cut by it. 0: they do not. */
  softness = 0;
  /** The scene's lights light the images: for smoke and dust, not for fire. Models have their material's light. */
  lit = false;
  /** The scene's fog covers the images. */
  foggy = true;
  /** Models turn with their way: their +Z goes first. */
  followsMotion = false;
  /** Other meshes some of the models are, by chance. */
  variants: ParticleVariant[] = [];

  /** The last particle of a system that does not go on for ever is gone. */
  readonly onFinished = new Signal<ParticleSystemBehaviour>();

  private _kind = ParticleKind.Image;
  private _blending = ParticleBlending.Alpha;
  private readonly _simulation: ParticleSimulation;
  private readonly _instances = new ParticleInstances();
  private readonly _sorter = new ParticleSorter();
  private readonly _bounds = Culling.sphere();
  private _bounded = false;
  private _playing = false;
  /** By `pause`: being asked for particles does not make it go on. */
  private _paused = false;
  private _started = false;
  private _finished = false;
  private _version = 0;
  private _written = -1;
  private _uploaded = -1;
  private _instanceBuffer: WebGLBuffer | null = null;
  private _loadedUri = '';
  private _previewing = false;
  /** How many are the system's own mesh, and not a variant. */
  private _ownCount = 0;
  private _previewSpeed = 1;
  private readonly _variants: ParticleVariants;
  /** The systems that make particles at moments of these. */
  private readonly _subs: ParticleSubEmitters<ParticleSystemBehaviour>;
  private readonly _ribbons: ParticleTrailLook;
  /** The draw going on is that of the trails. */
  private _ribboning = false;
  private _asked = false;
  private _ribboned = -1;
  /** More were born since the bounds were worked out. */
  private _unsettled = false;

  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    Object.assign(this, ParticleDefaults.settings());
    this._simulation = new ParticleSimulation(this);
    this._simulation.ray = COLLIDERS;
    this._ribbons = new ParticleTrailLook(gl);
    this._subs = new ParticleSubEmitters(() => this._simulation, (name) => this.parent?.findChild(name)?.getBehaviour(ParticleSystemBehaviour) ?? null);
    this._variants = new ParticleVariants(gl, () => this.changed());
    this.dress();
  }

  // ---- Playing ----

  /** Starts, or goes on after `pause`. */
  play(): void {
    if (!this._started || (!this._simulation.emitting && !this.count)) this.restart();
    this._playing = true;
    this._paused = false;
  }

  /** Stands still. */
  pause(): void {
    this._paused = true;
    this._playing = false;
  }

  /** No more are born. Those alive live on, unless `clear`. */
  stop(options: { clear?: boolean } = {}): void {
    this._simulation.stop();
    if (!options.clear) return;
    this._simulation.buffer.count = 0;
    this._simulation.trails.clear();
    this.changed();
  }

  /** From the start, with nothing alive, nor in the systems it asks for others. Playing or not stays as it was. */
  restart(): void {
    this._asked = this.isSubEmitter;
    this.sync();
    this._subs.restart();
    this._simulation.restart(this.place(), this.others);
    // It only makes those it is asked for.
    if (this._asked) this._simulation.stop();
    this._started = true;
    this._finished = false;
    this._subs.settle();
    this.changed();
  }

  /** Shows the moment `seconds` after the start: the same one each time, with a seed. */
  seek(seconds: number): void {
    this.restart();
    this._simulation.skip(seconds, this.place(), this.others);
    this._subs.settle();
    this.changed();
  }

  // ---- Others it asks, and being asked ----

  /** Whether a system above this one makes its particles (`subEmitters`): then it makes none by itself. */
  get isSubEmitter(): boolean {
    for (let e = this.parent?.transform.parent?.parentEntity; e; e = e.transform.parent?.parentEntity) {
      const above = e.getBehaviour(ParticleSystemBehaviour);
      if (!above?.subEmitters.length) continue;
      above.sync();
      if (above._subs.asks(this)) return true;
    }
    return false;
  }

  /** Finds the systems it asks. */
  private sync(): void {
    this._subs.sync(this.subEmitters);
    this._simulation.listener = this._subs.any ? this._subs : null;
  }

  /** What the systems it asks do after each of its steps when many are taken at once. */
  private get others(): (() => void) | undefined {
    return this._subs.any ? this._subs.follow : undefined;
  }

  /** @internal Makes particles for a system above it. */
  receive(count: number, options: ParticleEmitOptions): void {
    if (!this._started) this.restart();
    if (!this._paused) this._playing = true;
    this._simulation.emit(count, this.place(), options);
    this._unsettled = true;
  }

  /** @internal The system above it asked for all it wants for now. */
  settle(): void {
    if (this._unsettled) this.changed();
    this._subs.settle();
  }

  /** @internal Goes on by a step when the system above it takes many at once. */
  follow(): void {
    this._simulation.skip(PARTICLE_STEP, this.place(), this.others);
    this._unsettled = true;
  }

  /**
   * Makes particles now, also when it is not playing. They need no `play`.
   * @returns How many there was room for.
   */
  emit(count: number, options?: ParticleEmitOptions): number {
    if (!this._started) {
      this.restart();
      this._simulation.stop();
    }
    this._playing = true;
    this._paused = this._finished = false;
    const made = this._simulation.emit(count, this.place(), options);
    this.changed();
    return made;
  }

  /** How many are alive. */
  get count(): number {
    return this._simulation.buffer.count;
  }

  get isPlaying(): boolean {
    return this._playing;
  }

  /** Whether any is alive, or is still to be born, or a trail is still there. */
  get isAlive(): boolean {
    return this.count > 0 || this._simulation.trails.any || (this._started && this._simulation.emitting);
  }

  /** Seconds into the round. */
  get playTime(): number {
    return this._simulation.time;
  }

  /** An editor shows it going while the scene is edited. Never saved. */
  get previewing(): boolean {
    return this._previewing;
  }

  set previewing(on: boolean) {
    if (this._previewing === on) return;
    this._previewing = on;
    this._playing = on;
    this._paused = false;
    // One that is asked for particles may have some already.
    if (on && !(this._started && this.isSubEmitter)) this.restart();
    else if (on) return;
    else {
      this.stop({ clear: true });
      this._started = false;
    }
  }

  /** How fast the preview goes, over the system's own speed. Never saved. */
  get previewSpeed(): number {
    return this._previewSpeed;
  }

  set previewSpeed(speed: number) {
    this._previewSpeed = Math.max(speed, 0);
  }

  override get updatesInEditor(): boolean {
    return this._previewing;
  }

  override update(elapsed: number): void {
    super.update(elapsed);
    if (elapsed <= 0) return;
    if (!this._started && this.playOnStart) this.play();
    if (!this._playing) return;
    // It became one that others ask, or is no longer.
    if (this._asked !== this.isSubEmitter) this.restart();
    this.sync();
    if (this._simulation.advance(elapsed * Math.max(this.speed, 0) * (this._previewing ? this._previewSpeed : 1), this.place())) this.changed();
    this._subs.settle();
    if (!this._finished && !this._asked && !this.isAlive && !this._subs.alive) this.finish();
  }

  private finish(): void {
    this._finished = true;
    this.onFinished.emit(this);
    if (this.destroyWhenFinished && !this._previewing) this.parent?.scene?.removeTree(this.parent);
  }

  private place(): mat4 {
    if (!this.parent) return IDENTITY;
    this.parent.transform.updateMatrices();
    return this.parent.transform.modelMatrix;
  }

  /** The particles are others, or elsewhere. */
  private changed(): void {
    this._version++;
    this._unsettled = false;
    const mesh = Culling.localSphere(this.mesh?.meshData), own = mesh ? vec3.length(mesh.center) + mesh.radius : 1;
    const reach = this._kind === ParticleKind.Model ? Math.max(own, this._variants.reach) : own;
    this._bounded = ParticleInstances.bounds(this._bounds, this._simulation.buffer, this, this.drawnAs, reach);
    this.unroll();
  }

  /** The trails as they are now, inside the bounds. */
  private unroll(): void {
    const { trails, buffer, ahead } = this._simulation;
    trails.write(buffer, this, ahead);
    if (!trails.points) return;
    const { center, radius } = this._bounds, r = this._bounded ? radius : -Infinity;
    for (let c = 0; c < 3; c++) {
      least[c] = this._bounded ? center[c] - r : Infinity;
      most[c] = this._bounded ? center[c] + r : -Infinity;
    }
    const wide = trails.hold(least, most);
    this._bounds.radius = vec3.distance(least, most) / 2 + wide / 2;
    vec3.lerp(center, least, most, 0.5);
    this._bounded = true;
  }

  private get drawnAs(): ParticleStretch {
    const { x, y, z } = this.scale;
    return { images: this._kind === ParticleKind.Image, scale: [x, y, z], stretch: this.facing === ParticleFacing.Motion ? this.stretch : 0, follows: this.followsMotion };
  }

  // ---- What each particle is ----

  /** An image or a model. Changing it starts the new one with a plain material and mesh. */
  get kind(): ParticleKind {
    return this._kind;
  }

  set kind(kind: ParticleKind) {
    if (this._kind === kind) return;
    this._kind = kind;
    this.dress();
    this.changed();
  }

  get blending(): ParticleBlending {
    return this._blending;
  }

  set blending(blending: ParticleBlending) {
    this._blending = blending;
    if (this._kind === ParticleKind.Image) this.blend();
  }

  /** The mesh, material and drawing settings a kind starts with. */
  private dress(): void {
    const image = this._kind === ParticleKind.Image, old = this.shader;
    this.meshUri = '';
    this.mesh = new Mesh();
    this.mesh.meshData = image ? new SpriteMesh() : new CubePrimitive();
    const shader = image ? new ParticleShader(this._gl, new UnlitMaterial()) : new LitShader(this._gl, new LitMaterial());
    if (old && this._initialized) this.useShader(shader);
    else this.shader = shader;
    old?.destroy();
    this._loadedUri = '';
    this.renderLayer = image ? RenderLayer.TRANSPARENT : RenderLayer.OPAQUE;
    this.enableCullFace = this.writeToDephBuffer = this.castShadows = this.receiveShadows = this.inReflections = !image;
    this.blend();
  }

  private blend(): void {
    this.blendMode = ParticleSystemBehaviour.mixing(this._kind === ParticleKind.Image && this.adds);
  }

  private static mixing(adds: boolean): RendererBehaviour['blendMode'] {
    return { sourcefactor: BlendingSourceFactor.SRC_ALPHA, destfactor: adds ? BlendingDestinationFactor.ONE : BlendingDestinationFactor.ONE_MINUS_SRC_ALPHA };
  }

  private loadTexture(): void {
    const uri = this.textureUri, { material } = this.shader as ParticleShader;
    if (this._loadedUri === uri) return;
    this._loadedUri = uri;
    material.mainTex = undefined as unknown as Texture;
    if (uri) Resources.for(this._gl).getTexture(uri).then((texture) => {
      if (this._loadedUri === uri) material.mainTex = texture;
    }).catch((error) => console.error(`ParticleSystem: cannot load ${uri}`, error));
  }

  // ---- Drawing ----

  protected override initializeShader(): void {
    if (this._kind === ParticleKind.Model) this.shader?.setDefine('INSTANCED_FULL', true);
    super.initializeShader();
  }

  /** Whether images add their light to what is behind them. */
  get adds(): boolean {
    return this._blending === ParticleBlending.Additive;
  }

  /** Metres the images fade over now: none where the quality leaves it out. */
  get fadeDistance(): number {
    return this._kind === ParticleKind.Image && this.softness > 0 && EngineQuality.pick(true, 'softParticles') ? this.softness : 0;
  }

  override get readsScene(): boolean {
    return this._kind === ParticleKind.Image ? this.fadeDistance > 0 : super.readsScene;
  }

  override get isEmpty(): boolean {
    return !this.count && !this._simulation.trails.points;
  }

  override get deformationVersion(): number {
    return this._version;
  }

  override get drawOrder(): number {
    return SortingLayers.drawOrder(this.sortingLayer, this.orderInLayer);
  }

  override get serializesMesh(): boolean {
    return this._kind === ParticleKind.Model && super.serializesMesh;
  }

  /** In the world, the particles are already where they are. */
  override get drawMatrix(): mat4 {
    return this.space === ParticleSpace.World ? IDENTITY : super.drawMatrix;
  }

  override worldBounds(out: ReturnType<typeof Culling.sphere>): boolean {
    if (!this._bounded || !this.parent) return false;
    Culling.transformSphere(out, this._bounds, this.drawMatrix);
    out.radius += this.shader?.boundsMargin ?? 0;
    return true;
  }

  /** Images that cover one another are drawn from the furthest: for each view, as it sees them. */
  override prepareView(_planes: Float32Array, eye: vec3): void {
    if (this._kind !== ParticleKind.Image) return;
    // Here, and not when it is made: a system that was saved gets another shader as it is read.
    if (this.shader instanceof ParticleShader) this.shader.look = this;
    this.loadTexture();
    this.shader?.setDefine('PARTICLE_LIT', this.lit);
    if (this.adds || this.count < 2) return;
    if (this.sorting !== ParticleSorting.Distance) {
      if (this._written !== this._version) this.write(this._sorter.sortByAge(this._simulation.buffer, this.sorting === ParticleSorting.NewestOnTop));
      return;
    }
    vec3.copy(eyeInside, eye);
    if (this.space === ParticleSpace.Local && mat4.invert(toInside, this.drawMatrix)) vec3.transformMat4(eyeInside, eye, toInside);
    this.write(this._sorter.sort(this._simulation.buffer, eyeInside[0], eyeInside[1], eyeInside[2]));
  }

  private write(order: Uint32Array | null): void {
    const { buffer, ahead } = this._simulation, look = this.drawnAs;
    this._ownCount = buffer.count;
    if (this._kind === ParticleKind.Model) {
      this._variants.sync(this.variants);
      if (this._variants.any) {
        order = this._variants.split(buffer);
        this._ownCount = this._variants.ownCount;
        this._variants.upload((to, places, count) => to.write(buffer, this, look, ahead, places, count));
      }
    }
    this._instances.write(buffer, this, look, ahead, order, this._ownCount);
    this._written = this._version;
    this._uploaded = -1;
  }

  override get instancing(): InstanceSource | null {
    const gl = this._gl;
    if (this._ribboning) return this._ribbons.pieces;
    if (!this.count) return null;
    if (this._written !== this._version) this.write(null);
    const count = this._ownCount;
    this._instanceBuffer ??= gl.createBuffer();
    if (this._uploaded !== this._version && this._instanceBuffer) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this._instanceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, this._instances.data.subarray(0, count * FULL_INSTANCES.floats) as Float32Array<ArrayBuffer>, gl.DYNAMIC_DRAW);
      this._uploaded = this._version;
    }
    if (!this._instanceBuffer) return null;
    const others = this._kind === ParticleKind.Model && this.shader && this._variants.any ? this._variants.batches() : undefined;
    return { buffer: this._instanceBuffer, count, layout: FULL_INSTANCES, others };
  }

  /** Trails of models are drawn after what is solid; those of images, under them. */
  override get hasOverlay(): boolean {
    return this._kind === ParticleKind.Model && this._simulation.trails.points > 0;
  }

  override drawOverlay(): void {
    this.drawRibbons();
  }

  override draw(): void {
    if (this._kind === ParticleKind.Image) this.drawRibbons();
    if (this.count) super.draw();
  }

  /** Draws the trails as this renderer draws the rest, with their own shader. */
  private drawRibbons(): void {
    const own = this.shader, { trails } = this._simulation;
    if (!trails.points) return;
    if (this._ribboned !== this._version) this._ribbons.upload(trails);
    this._ribboned = this._version;
    this.shader = this._ribbons.shader(this.trails, this);
    this._ribboning = true;
    try {
      super.draw();
    } finally {
      this._ribboning = false;
      this.shader = own;
    }
  }

  protected override get drawnMesh(): GpuMesh {
    return this._ribboning ? this._ribbons.mesh : super.drawnMesh;
  }

  protected override setGlSettings(): void {
    if (!this._ribboning) return super.setGlSettings();
    const { enableCullFace, writeToDephBuffer, blendMode } = this;
    this.enableCullFace = this.writeToDephBuffer = false;
    this.blendMode = ParticleSystemBehaviour.mixing(this.trails.additive);
    super.setGlSettings();
    Object.assign(this, { enableCullFace, writeToDephBuffer, blendMode });
  }

  protected override issueDraw(): void {
    const { shader } = this;
    if (shader && this._ribboning) {
      const pieces = this._ribbons.pieces;
      if (!this.foggy) shader.setInt('u_fogEnabled', 0);
      if (pieces) this._gl.drawElementsInstanced(this._gl.TRIANGLES, 6, this.drawnMesh.indexType, 0, pieces.count);
      return;
    }
    if (!shader || !this.count) return;
    if (shader instanceof ParticleShader && !this.foggy) shader.setInt('u_fogEnabled', 0);
    if (this._ownCount) this._gl.drawElementsInstanced(this.drawPrimitiveType, this.indexCount, this.drawnMesh.indexType, 0, this._ownCount);
    if (this._kind !== ParticleKind.Model || !this._variants.any) return;
    for (const batch of this._variants.batches()) GpuMesh.drawBatch(this._gl, shader._shaderProgram, batch, FULL_INSTANCES, this.drawPrimitiveType);
  }

  override get trianglesDrawn(): number {
    return (this.indexCount / 3) * (this._kind === ParticleKind.Model ? this._ownCount : this.count) + (this._kind === ParticleKind.Model ? this._variants.triangles : 0) + this._ribbons.triangles;
  }

  override destroy(): void {
    if (this._instanceBuffer) this._gl.deleteBuffer(this._instanceBuffer);
    this._instanceBuffer = null;
    this._variants.destroy();
    this._ribbons.destroy();
    super.destroy();
  }

  // ---- Saving ----

  override toJsonObject(): JsonSerializedData {
    const json = SavedFields.write(this, [...SETTINGS, ...OWN], super.toJsonObject());
    const { color, color2, ...start } = this.start;
    json['start'] = { ...JSON.parse(JSON.stringify(start)), color: color.toJsonObject(), color2: color2.toJsonObject() };
    json['kind'] = this._kind;
    json['blending'] = this._blending;
    return json;
  }

  override fromJson(json: JsonSerializedData): void {
    this._kind = json['kind'] ?? ParticleKind.Image;
    this._blending = json['blending'] ?? ParticleBlending.Alpha;
    this.dress();
    super.fromJson(json);
    SavedFields.read(this, [...SETTINGS, ...OWN], json);
    const { color, color2, ...start } = json['start'] ?? {};
    Object.assign(this.start, JSON.parse(JSON.stringify(start)));
    if (color) this.start.color.fromJson(color);
    if (color2) this.start.color2.fromJson(color2);
  }

  /** Draws each particle with another shader and material, lit or not. */
  override useShader(shader: Shader): void {
    if (this._kind === ParticleKind.Model) shader.setDefine('INSTANCED_FULL', true);
    super.useShader(shader);
  }
}
