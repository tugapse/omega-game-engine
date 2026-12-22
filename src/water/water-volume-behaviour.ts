/**
 * @file WaterVolumeBehaviour.ts
 * @description Defines the behavior for a water volume entity, managing wave physics,
 * underwater visual effects, and exposing water level data to shader graphs.
 */
// The water under a surface drawn by something else (a shader graph): a volume
// as big as the entity's scale (x and z, in metres; its level at the entity's
// height), so the camera sees the look of under water when it goes in, scripts
// can float things on it, and graphs can read its level as a global value.
import type { mat4 } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { Color } from '../core/color';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { ShaderGlobals } from '../shader-graph/shader-globals';
import { UnderwaterSource } from './underwater-source';
import { sheetHeightAt } from './water-sheet';
import { WaterWaves, WaveSettings } from './water-waves';

/** The settings saved as they are. */
const PLAIN = [
  'waveHeight', 'waveLength', 'waveDirection', 'waveSpeed', 'choppiness', 'colorDepth',
  'underwater', 'underwaterSight', 'underwaterSway', 'caustics', 'sunRays', 'levelGlobal',
] as const;
const COLORS = ['shallowColor', 'deepColor'] as const;

/**
 * @class WaterVolumeBehaviour
 * @extends EntityBehaviour
 * @implements {WaveSettings}
 * @implements {UnderwaterSource}
 * @description Manages the physical and visual properties of a water volume entity, including wave simulation and underwater rendering effects.
 */
export class WaterVolumeBehaviour extends EntityBehaviour implements WaveSettings, UnderwaterSource {
  /**
   * @static
   * @override
   * @returns {WaterVolumeBehaviour} A new instance of WaterVolumeBehaviour.
   */
  static override instanciate(): WaterVolumeBehaviour {
    return new WaterVolumeBehaviour();
  }

  /**
   * @protected
   * @override
   * @type {string}
   * @description The internal class name identifier.
   */
  protected override _className = 'WaterVolumeBehaviour';

  /**
   * @property {number} waveHeight
   * @description The highest crest over the level (m), as near as the surface's own (0: flat).
   */
  waveHeight = 0;
  /**
   * @property {number} waveLength
   * @description Length of the longest wave (m).
   */
  waveLength = 9;
  /**
   * @property {number} waveDirection
   * @description Where the waves go: degrees from +x towards +z.
   */
  waveDirection = 30;
  /**
   * @property {number} waveSpeed
   * @description 1 for how fast waves of their length go.
   */
  waveSpeed = 1;
  /**
   * @property {number} choppiness
   * @description 0: round waves; 1: narrow crests and wide troughs.
   */
  choppiness = 0.4;

  /**
   * @property {Color} shallowColor
   * @description Colour where it is shallow.
   */
  shallowColor = new Color(0.25, 0.72, 0.7);
  /**
   * @property {Color} deepColor
   * @description Colour from `colorDepth` down.
   */
  deepColor = new Color(0.03, 0.2, 0.35);
  /**
   * @property {number} colorDepth
   * @description The depth (m) at which the colour is all the deep one.
   */
  colorDepth = 5;

  /**
   * @property {number} underwater
   * @description Strength of the look of everything while the camera is under the surface (0: none; 1: all of it).
   */
  underwater = 1;
  /**
   * @property {number} underwaterSight
   * @description How far one sees from under it (m).
   */
  underwaterSight = 25;
  /**
   * @property {number} underwaterSway
   * @description How much the picture sways under it.
   */
  underwaterSway = 0.5;
  /**
   * @property {number} caustics
   * @description Strength of the net of light seen on what is under it.
   */
  caustics = 0.6;
  /**
   * @property {number} sunRays
   * @description Strength of the shafts of sunlight in it.
   */
  sunRays = 0.5;

  /**
   * @property {string} levelGlobal
   * @description The name of the global value its level is given to shader graphs as (empty: none).
   */
  levelGlobal = '';

  /**
   * @property {WaterWaves} waves
   * @description The waves as they are now.
   */
  readonly waves = new WaterWaves();
  /**
   * @property {number} cell
   * @description The surface has no mesh of its own: every wave counts.
   */
  readonly cell = 0;
  /**
   * @private
   * @type {number}
   * @description Internal time accumulator for wave simulation.
   */
  private time = 0;
  /**
   * @private
   * @type {string}
   * @description The name of the global shader variable currently published for this entity.
   */
  private published = '';

  /**
   * @constructor
   * @description Initializes the WaterVolumeBehaviour, ensuring internal state tracking is set up.
   */
  constructor() {
    super();
    this._serializationIgnoreKeys.push('waves', 'cell', 'time', 'published');
  }

  /**
   * @getter sheetMatrix
   * @returns {mat4} The model matrix of the parent entity.
   */
  get sheetMatrix(): mat4 {
    return this.parent.transform.modelMatrix;
  }

  /**
   * @getter levelHeight
   * @returns {number} The world Y position (height) of the parent entity.
   */
  get levelHeight(): number {
    return this.parent.transform.worldPosition[1];
  }

  /**
   * @override
   * @param {number} elapsed - The time elapsed since the last frame.
   * @description Updates the internal time state and publishes the current water level to shader globals.
   */
  override update(elapsed: number): void {
    this.time += elapsed;
    this.publish();
  }

  /**
   * @override
   * @param {number} elapsed - The time elapsed since the last frame.
   * @description Updates the behavior during editor time steps.
   */
  override updateEditor(elapsed: number): void {
    this.update(elapsed);
  }

  /**
   * @override
   * @description Cleans up resources, specifically removing the published global shader variable if one exists.
   */
  override destroy(): void {
    if (this.published) ShaderGlobals.delete(this.published);
    this.published = '';
  }

  /**
   * @method heightAt
   * @param {number} x - The X coordinate in world space.
   * @param {number} z - The Z coordinate in world space.
   * @returns {number | undefined} The world height of the surface at the given point, or undefined if no water exists there.
   * @description Calculates the world height of the water surface at a specific (x, z) coordinate, incorporating wave effects.
   */
  heightAt(x: number, z: number): number | undefined {
    this.parent.transform.updateMatrices();
    this.waves.set(this, this.time);
    return sheetHeightAt(this.parent.transform.modelMatrix, this.waves, 0, x, z);
  }

  /**
   * @method isUnder
   * @param {ArrayLike<number>} point - An array-like structure representing a world point [x, y, z].
   * @returns {boolean} True if the point's Y coordinate is below the calculated water surface height at that location.
   * @description Checks if a given world point lies beneath the current water surface.
   */
  isUnder(point: ArrayLike<number>): boolean {
    const height = this.heightAt(point[0], point[2]);
    return height !== undefined && point[1] < height;
  }

  /**
   * @private
   * @method publish
   * @description Publishes the current water level height to the ShaderGlobals system under the name specified by `levelGlobal`.
   * If the published name changes, the old global variable is deleted before setting the new one.
   */
  private publish(): void {
    const name = this.levelGlobal.trim();
    if (this.published && this.published !== name) ShaderGlobals.delete(this.published);
    this.published = name;
    if (name && this.parent) ShaderGlobals.set(name, this.levelHeight);
  }

  /**
   * @override
   * @returns {JsonSerializedData} A JSON representation of the current state of the behaviour, including all configurable properties.
   * @description Serializes the behaviour's state, ensuring complex objects like Color are also serialized correctly.
   */
  override toJsonObject(): JsonSerializedData {
    const json = super.toJsonObject();
    for (const key of PLAIN) json[key] = this[key];
    for (const key of COLORS) json[key] = this[key].toJsonObject();
    return json;
  }

  /**
   * @override
   * @param {JsonSerializedData} json - The data structure containing the serialized state.
   * @description Deserializes the behaviour's state from a JSON object, populating properties accordingly.
   */
  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    const self = this as Record<string, unknown>;
    for (const key of PLAIN) if (json[key] !== undefined && json[key] !== null) self[key] = json[key];
    for (const key of COLORS) if (json[key]) this[key].fromJson(json[key]);
  }
}