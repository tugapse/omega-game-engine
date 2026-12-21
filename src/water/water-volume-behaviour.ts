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

export class WaterVolumeBehaviour extends EntityBehaviour implements WaveSettings, UnderwaterSource {
  static override instanciate(): WaterVolumeBehaviour {
    return new WaterVolumeBehaviour();
  }

  protected override _className = 'WaterVolumeBehaviour';

  /** The highest crest over the level (m), as near as the surface's own (0: flat). */
  waveHeight = 0;
  /** Length of the longest wave (m). */
  waveLength = 9;
  /** Where the waves go: degrees from +x towards +z. */
  waveDirection = 30;
  /** 1 for how fast waves of their length go. */
  waveSpeed = 1;
  /** 0: round waves; 1: narrow crests and wide troughs. */
  choppiness = 0.4;

  /** Colour where it is shallow. */
  shallowColor = new Color(0.25, 0.72, 0.7);
  /** Colour from `colorDepth` down. */
  deepColor = new Color(0.03, 0.2, 0.35);
  /** The depth (m) at which the colour is all the deep one. */
  colorDepth = 5;

  /** Strength of the look of everything while the camera is under the surface (0: none; 1: all of it). */
  underwater = 1;
  /** How far one sees from under it (m). */
  underwaterSight = 25;
  /** How much the picture sways under it. */
  underwaterSway = 0.5;
  /** Strength of the net of light seen on what is under it. */
  caustics = 0.6;
  /** Strength of the shafts of sunlight in it. */
  sunRays = 0.5;

  /** The name of the global value its level is given to shader graphs as (empty: none). */
  levelGlobal = '';

  /** The waves as they are now. */
  readonly waves = new WaterWaves();
  /** The surface has no mesh of its own: every wave counts. */
  readonly cell = 0;
  private time = 0;
  private published = '';

  constructor() {
    super();
    this._serializationIgnoreKeys.push('waves', 'cell', 'time', 'published');
  }

  get sheetMatrix(): mat4 {
    return this.parent.transform.modelMatrix;
  }

  get levelHeight(): number {
    return this.parent.transform.worldPosition[1];
  }

  override update(elapsed: number): void {
    this.time += elapsed;
    this.publish();
  }

  override updateEditor(elapsed: number): void {
    this.update(elapsed);
  }

  override destroy(): void {
    if (this.published) ShaderGlobals.delete(this.published);
    this.published = '';
  }

  /**
   * The world height of the surface over a point, its waves included.
   * @returns The height, or undefined where there is no water.
   */
  heightAt(x: number, z: number): number | undefined {
    this.parent.transform.updateMatrices();
    this.waves.set(this, this.time);
    return sheetHeightAt(this.parent.transform.modelMatrix, this.waves, 0, x, z);
  }

  /** Whether a point of the world is in the water: under its surface as it is now. */
  isUnder(point: ArrayLike<number>): boolean {
    const height = this.heightAt(point[0], point[2]);
    return height !== undefined && point[1] < height;
  }

  /** Gives its level to the graphs that read it, under the name chosen now. */
  private publish(): void {
    const name = this.levelGlobal.trim();
    if (this.published && this.published !== name) ShaderGlobals.delete(this.published);
    this.published = name;
    if (name && this.parent) ShaderGlobals.set(name, this.levelHeight);
  }

  override toJsonObject(): JsonSerializedData {
    const json = super.toJsonObject();
    for (const key of PLAIN) json[key] = this[key];
    for (const key of COLORS) json[key] = this[key].toJsonObject();
    return json;
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    const self = this as Record<string, unknown>;
    for (const key of PLAIN) if (json[key] !== undefined && json[key] !== null) self[key] = json[key];
    for (const key of COLORS) if (json[key]) this[key].fromJson(json[key]);
  }
}
