// Ground textures made in code, so a terrain looks like something before any
// image is given to it: grass, dirt, rock, snow, sand, gravel, a forest's floor and cobbles
// (grounds/drawn-grounds.ts), and a grid that measures (measure-grid.ts). Each is a tiling height field turned into a colour (alpha = height, for the height
// blend) and a normal map (alpha = roughness). Pure TypeScript, tested in Node.
import { MeasureGrid } from './measure-grid';
import { DRAWN_GROUNDS } from './grounds/drawn-grounds';
import { GroundField } from './grounds/ground-field';
import { Smooth } from '../core/smooth';

/** The kinds of ground a texture can be generated for. */
export type GroundKind = 'grass' | 'dirt' | 'rock' | 'snow' | 'sand' | 'gravel' | 'forest' | 'cobble' | 'grid';

/**
 * @type {GroundKind[]}
 * @description The grounds a layer is offered. The grid is not one of them: it is a guide (TerrainMaterial.guide).
 */
export const GROUND_KINDS: GroundKind[] = ['grass', 'dirt', 'rock', 'snow', 'sand', 'gravel', 'forest', 'cobble'];

/**
 * @interface GroundTexture
 * @description Defines the structure for a generated ground texture asset.
 */
export interface GroundTexture {
  /** The size of the texture in texels (must be a power of two, 64 or more). */
  size: number;
  /** RGBA: colour, alpha the height (0 to 255). */
  albedo: Uint8Array;
  /** RGBA: tangent-space normal (x along u, y along v, z out), alpha the roughness. */
  normal: Uint8Array;
}

/** Ground textures made without images. */
export class GroundTextures {
  /**
   * Generates a complete ground texture asset for a specified terrain kind.
   * @param {GroundKind} kind The type of ground texture to generate (e.g., 'grass', 'rock').
   * @param {number} [size=256] The resolution of the texture in texels. Must be a power of two >= 64.
   * @param {number} [seed=1] The seed used for the underlying noise generation.
   * @returns {GroundTexture} The generated texture object containing albedo and normal maps.
   */
  static create(kind: GroundKind, size = 256, seed = 1): GroundTexture {
    if (kind === 'grid') return MeasureGrid.texture(size);
    const { draw, bump } = DRAWN_GROUNDS[kind], field = new GroundField(size, seed + GROUND_KINDS.indexOf(kind) * 7), { heights, colors, roughness } = field;
    draw(field, seed);
    const albedo = new Uint8Array(size * size * 4), normal = new Uint8Array(size * size * 4), byte = (v: number) => Math.round(Smooth.clamp01(v) * 255);
    const k = bump * (size / 256);
    for (let y = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, i++) {
        for (let c = 0; c < 3; c++) albedo[i * 4 + c] = byte(colors[i * 3 + c]);
        albedo[i * 4 + 3] = byte(heights[i]);
        const dx = (heights[field.index(x + 1, y)] - heights[field.index(x - 1, y)]) * k, dy = (heights[field.index(x, y + 1)] - heights[field.index(x, y - 1)]) * k, len = Math.hypot(dx, dy, 1);
        normal[i * 4] = byte((-dx / len) * 0.5 + 0.5);
        normal[i * 4 + 1] = byte((-dy / len) * 0.5 + 0.5);
        normal[i * 4 + 2] = byte((1 / len) * 0.5 + 0.5);
        normal[i * 4 + 3] = byte(roughness[i]);
      }
    }
    return { size, albedo, normal };
  }
}
