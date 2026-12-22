/**
 * @fileoverview Provides utility functions for calculating the height of a water sheet
 * at a specific world coordinate, incorporating wave effects.
 * @module water-sheet
 */
// A sheet of water as a 1 × 1 m square turned only around y, scaled and moved
// by its entity: where a point of the world is on it, and the waves' height there.
import { mat4 } from 'gl-matrix';
import { WaterWaves } from './water-waves';

/**
 * The world height of the surface over a point, waves included.
 * @param matrix The sheet's model matrix (up to date).
 * @param waves Its waves, set for now.
 * @param cell Distance between its mesh's vertices (m), 0 for all the waves.
 * @param x World x.
 * @param z World z.
 * @returns The height, or undefined where the sheet does not reach.
 */
export function sheetHeightAt(matrix: mat4, waves: WaterWaves, cell: number, x: number, z: number): number | undefined {
  const m = matrix;
  // Into the 1 × 1 m square: the sheet turns only around y.
  const dx = x - m[12], dz = z - m[14], det = m[0] * m[10] - m[8] * m[2];
  if (!det) return undefined;
  const u = (dx * m[10] - dz * m[8]) / det, v = (dz * m[0] - dx * m[2]) / det;
  if (Math.abs(u) > 0.5 || Math.abs(v) > 0.5) return undefined;
  return m[13] + waves.heightAt(x, z, cell);
}