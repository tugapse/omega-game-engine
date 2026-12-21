// What the underwater effect needs of a water: where its surface is, its
// waves, its colours and how the view under it looks. A WaterBehaviour (the
// engine's water) and a WaterVolumeBehaviour (under a surface of one's own,
// such as a shader graph) both give it.
import type { mat4 } from 'gl-matrix';
import type { Color } from '../core/color';
import type { WaterWaves } from './water-waves';

export interface UnderwaterSource {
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
  readonly shallowColor: Color;
  readonly deepColor: Color;
  /** The depth (m) at which the colour is all the deep one. */
  readonly colorDepth: number;
  /** Strength of the look under it (0: none). */
  readonly underwater: number;
  readonly underwaterSight: number;
  readonly underwaterSway: number;
  readonly caustics: number;
  readonly sunRays: number;
  /** Whether a point of the world is under its surface as it is now. */
  isUnder(point: ArrayLike<number>): boolean;
}
