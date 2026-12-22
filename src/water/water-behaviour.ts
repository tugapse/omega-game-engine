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
import { sheetHeightAt } from './water-sheet';
import { UnderwaterSource } from './underwater-source';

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

/**
 * Represents the physical and visual properties of a body of water in the scene.
 * It inherits from MeshRendererBehaviour to handle rendering, and implements
 * WaveSettings and UnderwaterSource to manage wave dynamics and underwater effects.
 */
export class WaterBehaviour extends MeshRendererBehaviour implements WaveSettings, UnderwaterSource {
  /**
   * Creates an instance of WaterBehaviour.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context.
   * @returns {WaterBehaviour} A new WaterBehaviour instance.
   */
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

  /**
   * Initializes the WaterBehaviour.
   * Sets rendering properties and initializes the shader and mesh data.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context.
   */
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

  /**
   * Gets the world height of the water surface at the entity's position.
   * @returns {number} The height of the water level.
   */
  override get levelHeight(): number {
    return this.parent.transform.worldPosition[1];
  }

  /**
   * Determines if the water should read the scene behind it for rendering.
   * @returns {boolean} True if the water reads the scene.
   */
  override get readsScene(): boolean {
    return true;
  }

  /**
   * Determines if the water should reflect the sky (or scene).
   * @returns {boolean} True if reflection is enabled and not set to 'color'.
   */
  override get reflectsSky(): boolean {
    return this.reflectionSource !== 'color' && this.reflection > 0;
  }

  /**
   * Determines if the mesh data should be serialized.
   * @returns {boolean} Always false for this behaviour.
   */
  override get serializesMesh(): boolean {
    return false;
  }

  /**
   * Distance between the mesh's vertices now (m).
   * @returns {number} The cell size of the water mesh.
   */
  get cell(): number {
    return this.size / (this.mesh.meshData as WaterMesh).divisions;
  }

  /**
   * Its longest side (m).
   * @returns {number} The maximum dimension of the water sheet in world space.
   */
  private get size(): number {
    const m = this.parent.transform.modelMatrix;
    return Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[8], m[9], m[10]));
  }

  /**
   * Initializes the behaviour.
   * Updates the parent entity's update flag if `playInEditor` is true.
   * @returns {boolean} True if initialization was successful.
   */
  override initialize(): boolean {
    const ok = super.initialize();
    // The scene only updates entities flagged for it while editing.
    if (this.playInEditor && this.parent) this.parent.updateInEditor = true;
    return ok;
  }

  /**
   * Draws the water surface.
   * Updates the wave state before calling the parent's draw method.
   */
  override draw(): void {
    this.fitMesh();
    this.waves.set(this, this._time);
    super.draw();
  }

  /**
   * Divides the sheet mesh dynamically based on the water's size and the required wave detail.
   * If the mesh data is unchanged, it returns early.
   */
  private fitMesh(): void {
    const mesh = WaterMesh.of(WaterMesh.divisionsFor(this.size, WaterWaves.shortest(this.waveLength)));
    if (mesh === this.mesh.meshData) return;
    this.mesh.meshData = mesh;
    this.shader?.initBuffers(this._gl, mesh);
  }

  /**
   * Calculates the world-space bounding sphere for the water sheet, accounting for wave height.
   * @param {Sphere} out The sphere object to populate with the bounds.
   * @returns {boolean} True if the bounds were successfully calculated.
   */
  override worldBounds(out: Sphere): boolean {
    const local = Culling.localSphere(this.mesh.meshData);
    if (!local || !this.parent) return false;
    Culling.transformSphere(out, local, this.parent.transform.modelMatrix);
    out.radius += Math.abs(this.waveHeight);
    return true;
  }

  /**
   * Calculates the point on the water sheet closest to the camera.
   * This is used for reflection calculations.
   * @returns {vec3} The world position of the reflection point on the water surface.
   */
  protected override reflectionPoint(): vec3 {
    const matrix = this.transform.modelMatrix, toSheet = mat4.invert(inverse, matrix);
    if (!toSheet) return this.transform.worldPosition;
    const [x, , z] = vec3.transformMat4(point, Camera.mainCamera.transform.worldPosition, toSheet);
    const onSheet = (v: number) => Math.min(Math.max(v, -0.5), 0.5);
    return vec3.transformMat4(point, vec3.set(point, onSheet(x), 0, onSheet(z)), matrix);
  }

  /**
   * Calculates the world height of the water surface at a specific world coordinate.
   * This incorporates wave displacement.
   * @param {number} x World x coordinate.
   * @param {number} z World z coordinate.
   * @returns {number | undefined} The height at (x, z), or undefined if the point is outside the water area.
   */
  heightAt(x: number, z: number): number | undefined {
    this.parent.transform.updateMatrices();
    this.waves.set(this, this._time);
    return sheetHeightAt(this.parent.transform.modelMatrix, this.waves, this.cell, x, z);
  }

  /**
   * Gets the model matrix of the water sheet in world space.
   * @returns {mat4} The sheet's model matrix.
   */
  get sheetMatrix(): mat4 {
    return this.transform.modelMatrix;
  }

  /**
   * Checks if a given world point is submerged beneath the current water surface.
   * @param {ArrayLike<number>} point An array representing the world coordinates [x, y, z].
   * @returns {boolean} True if the point's y-coordinate is below the water height at that (x, z).
   */
  isUnder(point: ArrayLike<number>): boolean {
    const height = this.heightAt(point[0], point[2]);
    return height !== undefined && point[1] < height;
  }

  /**
   * Serializes the WaterBehaviour state to a JSON object.
   * @returns {JsonSerializedData} The serialized data structure.
   */
  override toJsonObject(): JsonSerializedData {
    const json: JsonSerializedData = EntityBehaviour.prototype.toJsonObject.call(this);
    for (const key of PLAIN) json[key] = this[key];
    for (const key of COLORS) json[key] = this[key].toJsonObject();
    return json;
  }

  /**
   * Deserializes the WaterBehaviour state from a JSON object.
   * @param {JsonSerializedData} json The JSON data to load.
   */
  override fromJson(json: JsonSerializedData): void {
    EntityBehaviour.prototype.fromJson.call(this, json);
    // Waters saved before they could mirror the sky keep their colour.
    if (json['reflectionColor'] && !json['reflectionSource']) this.reflectionSource = 'color';
    const self = this as Record<string, unknown>;
    for (const key of PLAIN) if (json[key] !== undefined && json[key] !== null) self[key] = json[key];
    for (const key of COLORS) if (json[key]) this[key].fromJson(json[key]);
  }
}