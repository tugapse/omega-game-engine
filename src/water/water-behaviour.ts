// A sheet of water: level at the entity's height and as big as its scale (x and
// z, in metres). It is drawn over a copy of the scene, so its colour follows
// the depth of what is under it, and foam gathers where that is shallow: at the
// shore and around whatever stands in it.
import { mat4, vec3 } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { MeshRendererBehaviour } from '../behaviours/renderer/mesh-renderer-behaviour';
import { Color } from '../core/color';
import { Culling, Sphere } from '../core/render/culling';
import { RenderLayer } from '../enums';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { Camera } from '../entities/camera';
import { WaterMesh } from './water-mesh';
import { WaterShader } from './water-shader';
import { WaterWaves, WaveSettings } from './water-waves';

/** What the water mirrors: one colour everywhere, the sky, or the sky and what is on the screen (the shore, trees, boats). */
export type WaterReflection = 'color' | 'sky' | 'scene';

const inverse = mat4.create(), point = vec3.create();

/** The settings saved as they are. */
const PLAIN = [
  'waveHeight', 'waveLength', 'waveDirection', 'waveSpeed', 'choppiness', 'ripples',
  'colorDepth', 'clarity', 'refraction', 'reflectionSource', 'reflection', 'glint',
  'foam', 'foamDepth', 'foamSize', 'foamSpeed', 'crestFoam',
  'underwater', 'underwaterSight', 'underwaterSway', 'caustics', 'sunRays',
  'receiveShadows', 'playInEditor',
] as const;
const COLORS = ['shallowColor', 'deepColor', 'reflectionColor', 'foamColor'] as const;

export class WaterBehaviour extends MeshRendererBehaviour implements WaveSettings {
  static override instanciate(gl: WebGL2RenderingContext): WaterBehaviour {
    return new WaterBehaviour(gl);
  }

  protected override _className = 'WaterBehaviour';
  override statsGroup = 'water';

  /** The highest crest over the level (m). */
  waveHeight = 0.25;
  /** Length of the longest wave (m). */
  waveLength = 9;
  /** Where the waves go: degrees from +x towards +z. */
  waveDirection = 30;
  /** 1 for how fast waves of their length go. */
  waveSpeed = 1;
  /** 0: round waves; 1: narrow crests and wide troughs. */
  choppiness = 0.4;
  /** Strength of the small ripples (0 to 1, or more). */
  ripples = 0.6;

  /** Colour where it is shallow. */
  shallowColor = new Color(0.25, 0.72, 0.7);
  /** Colour from `colorDepth` down. */
  deepColor = new Color(0.03, 0.2, 0.35);
  /** The depth (m) at which the colour is all the deep one. */
  colorDepth = 5;
  /** How far one sees through it (m). */
  clarity = 6;
  /** How much the waves bend what is under them. */
  refraction = 0.5;

  /** What it mirrors, seen at a low angle. */
  reflectionSource: WaterReflection = 'scene';
  /** That colour; with the others, what tints it (white: as it is). */
  reflectionColor = new Color(1, 1, 1);
  /** Strength of that reflection (0 to 1). */
  reflection = 0.8;
  /** Strength of the sun's glint. */
  glint = 1;

  /** Colour of the foam. */
  foamColor = new Color(1, 1, 1);
  /** How much foam there is (0 to 1). */
  foam = 0.9;
  /** The depth (m) at which the shore's foam ends: a gentle beach has a wider band. */
  foamDepth = 0.6;
  /** Size of its bubbles (m). */
  foamSize = 0.5;
  /** How fast it changes. */
  foamSpeed = 1;
  /** Foam on the crests (0 to 1). */
  crestFoam = 0;

  /** Strength of the look of everything while the camera is under the surface (0: none; 1: all of it). */
  underwater = 1;
  /** How far one sees from under it (m). */
  underwaterSight = 25;
  /** How much the picture sways under it. */
  underwaterSway = 0.5;
  /** Strength of the net of light the waves draw on what is under them, seen from there. */
  caustics = 0.6;
  /** Strength of the shafts of sunlight in the water. */
  sunRays = 0.5;

  /** The waves move while the scene is edited too. */
  playInEditor = true;

  /** The waves as they are now. */
  readonly waves = new WaterWaves();

  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    this.renderLayer = RenderLayer.TRANSPARENT;
    this.castShadows = false;
    // The shader mixes what is behind in: the water itself is drawn solid.
    this.enableBlend = false;
    // Seen from under it too.
    this.enableCullFace = false;
    this.mesh.meshData = WaterMesh.of(16);
    this.shader = new WaterShader(gl, this);
    this._serializationIgnoreKeys.push('waves');
  }

  override get levelHeight(): number {
    return this.parent.transform.worldPosition[1];
  }

  override get readsScene(): boolean {
    return true;
  }

  /** Keeps the sky's cubemap up to date while the water mirrors it. */
  override get reflectsSky(): boolean {
    return this.reflectionSource !== 'color' && this.reflection > 0;
  }

  override get serializesMesh(): boolean {
    return false;
  }

  /** Distance between the mesh's vertices now (m). */
  get cell(): number {
    return this.size / (this.mesh.meshData as WaterMesh).divisions;
  }

  /** Its longest side (m). */
  private get size(): number {
    const m = this.parent.transform.modelMatrix;
    return Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[8], m[9], m[10]));
  }

  override initialize(): boolean {
    const ok = super.initialize();
    // The scene only updates entities flagged for it while editing.
    if (this.playInEditor && this.parent) this.parent.updateInEditor = true;
    return ok;
  }

  override draw(): void {
    this.fitMesh();
    this.waves.set(this, this._time);
    super.draw();
  }

  /** Divides the sheet as finely as its size and its waves need. */
  private fitMesh(): void {
    const mesh = WaterMesh.of(WaterMesh.divisionsFor(this.size, WaterWaves.shortest(this.waveLength)));
    if (mesh === this.mesh.meshData) return;
    this.mesh.meshData = mesh;
    this.shader?.initBuffers(this._gl, mesh);
  }

  /** The flat sheet's bounds, and room for its waves. */
  override worldBounds(out: Sphere): boolean {
    const local = Culling.localSphere(this.mesh.meshData);
    if (!local || !this.parent) return false;
    Culling.transformSphere(out, local, this.parent.transform.modelMatrix);
    out.radius += Math.abs(this.waveHeight);
    return true;
  }

  /**
   * The point of the sheet nearest the camera: one sheet can be the water of
   * many places, each with its own probe.
   */
  protected override reflectionPoint(): vec3 {
    const matrix = this.transform.modelMatrix, toSheet = mat4.invert(inverse, matrix);
    if (!toSheet) return this.transform.worldPosition;
    const [x, , z] = vec3.transformMat4(point, Camera.mainCamera.transform.worldPosition, toSheet);
    const onSheet = (v: number) => Math.min(Math.max(v, -0.5), 0.5);
    return vec3.transformMat4(point, vec3.set(point, onSheet(x), 0, onSheet(z)), matrix);
  }

  /**
   * The world height of the surface over a point, waves included: to float
   * things on it, or to tell what is under it.
   * @param x World x.
   * @param z World z.
   * @returns The height, or undefined where there is no water.
   */
  heightAt(x: number, z: number): number | undefined {
    this.parent.transform.updateMatrices();
    const m = this.parent.transform.modelMatrix;
    // Into the 1 × 1 m square: the sheet turns only around y.
    const dx = x - m[12], dz = z - m[14], det = m[0] * m[10] - m[8] * m[2];
    if (!det) return undefined;
    const u = (dx * m[10] - dz * m[8]) / det, v = (dz * m[0] - dx * m[2]) / det;
    if (Math.abs(u) > 0.5 || Math.abs(v) > 0.5) return undefined;
    this.waves.set(this, this._time);
    return m[13] + this.waves.heightAt(x, z, this.cell);
  }

  /** Whether a point of the world is in the water: under its surface as it is now. */
  isUnder(point: ArrayLike<number>): boolean {
    const height = this.heightAt(point[0], point[2]);
    return height !== undefined && point[1] < height;
  }

  // Not the renderers' own: its mesh, its shader and how it is drawn are always the same.
  override toJsonObject(): JsonSerializedData {
    const json: JsonSerializedData = EntityBehaviour.prototype.toJsonObject.call(this);
    for (const key of PLAIN) json[key] = this[key];
    for (const key of COLORS) json[key] = this[key].toJsonObject();
    return json;
  }

  override fromJson(json: JsonSerializedData): void {
    EntityBehaviour.prototype.fromJson.call(this, json);
    // Waters saved before they could mirror the sky keep their colour.
    if (json['reflectionColor'] && !json['reflectionSource']) this.reflectionSource = 'color';
    const self = this as Record<string, unknown>;
    for (const key of PLAIN) if (json[key] !== undefined && json[key] !== null) self[key] = json[key];
    for (const key of COLORS) if (json[key]) this[key].fromJson(json[key]);
  }
}
