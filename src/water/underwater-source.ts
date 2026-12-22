/**
 * Defines the necessary properties for an underwater effect to interact with a water body.
 * This interface aggregates data about the water's surface, wave characteristics,
 * and optical properties (color, depth, sight) required by rendering systems.
 */
import type { mat4 } from 'gl-matrix';
import type { Color } from '../core/color';
import type { WaterWaves } from './water-waves';

/**
 * @interface UnderwaterSource
 * @description Defines the required properties for an underwater effect to interact with a water body.
 * This interface aggregates data about the water's surface, wave characteristics,
 * and optical properties (color, depth, sight) required by rendering systems.
 */
export interface UnderwaterSource {
  /** Whether this source is currently active. */
  readonly active: boolean;
  /** The sheet's model matrix: a 1 × 1 m square scaled and moved by its entity. */
  readonly sheetMatrix: mat4;
  /** The height of its level (m). */
  readonly levelHeight: number;
  /** The highest crest over the level (m). */
  readonly waveHeight: number;
  /** Distance between the surface's vertices (m), 0 for all the waves. */
  readonly cell: number;
  /** Its waves, set for now. */
  readonly waves: WaterWaves;
  /** The color of the water in shallow areas. */
  readonly shallowColor: Color;
  /** The color of the water in deep areas. */
  readonly deepColor: Color;
  /** The depth (m) at which the colour transitions to the deep color. */
  readonly colorDepth: number;
  /** Strength of the look under it (0: none). */
  readonly underwater: number;
  /** Controls the visibility/sight underwater. */
  readonly underwaterSight: number;
  /** Controls the sway/movement effect underwater. */
  readonly underwaterSway: number;
  /** Controls the intensity of caustics projected onto the surface below. */
  readonly caustics: number;
  /** Controls the intensity of sun rays penetrating the water. */
  readonly sunRays: number;
  /**
   * Determines if a specific point in world space is currently located beneath this water surface.
   * @param point An array-like structure representing the coordinates [x, y, z] of the point.
   * @returns True if the point is under the surface, false otherwise.
   */
  isUnder(point: ArrayLike<number>): boolean;
}