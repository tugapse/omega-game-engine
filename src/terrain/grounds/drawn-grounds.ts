/** The grounds of the terrain's layers, drawn as they are seen from above: about five metres a side. */
import { Smooth } from '../../core/smooth';
import { GrassGround } from '../grass/grass-ground';
import { GroundField, Rgb } from './ground-field';
import { GroundPieces } from './ground-pieces';

const { mix } = GroundField;
const step = Smooth.step;

/** Earth: crumbs and clods over damp and dry patches. */
function earth(field: GroundField, dark: Rgb, light: Rgb, low = 0.3): void {
  const cell = { edge: 0, id: 0 };
  field.fill((u, v, i) => {
    field.cell(u + field.at(u, v, 16) * 0.012, v, 52, cell);
    const patch = field.fractal(u, v, 4, 3), clod = step(0, 0.35, cell.edge), fine = field.fractal(u, v, 32, 4), loose = step(-0.1, 0.35, field.at(u, v, 6));
    field.heights[i] = Smooth.clamp01(low + patch * 0.14 + clod * (0.04 + 0.1 * cell.id) * loose + fine * 0.16);
    field.paint(i, mix(dark, light, 0.45 + patch * 0.75 + fine * 0.35 + (cell.id - 0.5) * 0.22 * loose), 0.86 + 0.14 * clod + fine * 0.3);
    field.roughness[i] = 0.93 - Math.max(-patch, 0) * 0.12;
  });
}

const GREYS: readonly Rgb[] = [[0.47, 0.45, 0.42], [0.4, 0.38, 0.36], [0.55, 0.52, 0.47], [0.48, 0.42, 0.35], [0.36, 0.36, 0.37], [0.52, 0.46, 0.39]];

/** How each ground is drawn, and how strong its relief is. */
export const DRAWN_GROUNDS = {
  grass: { bump: 1, draw: (field: GroundField, seed: number) => {
    const { heights, colors } = GrassGround.draw(field.size, seed);
    field.heights.set(heights);
    field.colors.set(colors);
  } },
  dirt: { bump: 3.4, draw: (field: GroundField) => {
    earth(field, [0.225, 0.165, 0.112], [0.42, 0.325, 0.225]);
    GroundPieces.stones(field, { count: 420, radius: [0.003, 0.014], broken: 0.4, tall: 0.16, base: [0.34, 0.42], colors: [[0.44, 0.38, 0.31], [0.5, 0.46, 0.4], [0.36, 0.31, 0.26]] });
    GroundPieces.leaves(field, { count: 260, length: [0.01, 0.03], width: 0.09, base: [0.42, 0.55], colors: [[0.5, 0.43, 0.28], [0.36, 0.28, 0.18]] });
  } },
  rock: { bump: 6, draw: (field: GroundField) => {
    const cell = { edge: 0, id: 0 };
    field.fill((u, v, i) => {
      // Tilted beds, worn along sharp ridges and broken by a few long cracks.
      const bend = field.fractal(u, v, 3, 3), wu = u + bend * 0.07, wv = v + field.at(u, v, 5) * 0.05;
      field.cell(wu, wv, 5, cell);
      const block = cell.id, crack = (1 - step(0.004, 0.045, cell.edge)) * step(0, 0.4, field.at(u, v, 4));
      field.cell(wu + 0.31, wv * 1 + 0.17, 17, cell);
      const chip = cell.id, chipped = step(-0.05, 0.3, field.at(u, v, 7)), t = v * 13 + u * 3 + bend * 2.4, beds = t - Math.floor(t), ledge = step(0, 0.8, beds) * (1 - step(0.88, 1, beds));
      let ridges = 0, amount = 0.5;
      for (let o = 8; o <= 128; o *= 2, amount *= 0.55) ridges += (1 - Math.abs(field.at(wu, wv, o)) * 2.2) * amount;
      const grain = field.at(u, v, 200) * 0.5 + (field.random() - 0.5) * 0.5, facets = (chip - 0.5) * chipped;
      field.heights[i] = Smooth.clamp01(0.14 + block * 0.12 + facets * 0.14 + ledge * 0.16 + ridges * 0.42 + grain * 0.035 - crack * 0.26);
      const stain = field.fractal(u, v, 4, 5), light = 0.62 + block * 0.1 + facets * 0.2 + ridges * 0.3 + ledge * 0.12 - (1 - step(0.02, 0.16, beds)) * 0.12 + grain * 0.2 - crack * 0.4;
      const lichen = step(0.16, 0.3, field.fractal(u + 0.4, v, 9, 5)) * step(-0.25, 0.1, field.at(u, v, 90)) * (1 - crack);
      field.paint(i, mix(mix([0.51, 0.49, 0.46], [0.5, 0.42, 0.33], 0.3 + stain * 0.9), [0.58, 0.58, 0.5], lichen * 0.35), light);
      field.roughness[i] = 0.84;
    });
    field.hollows(1, 4.5);
    field.hollows(5, 3.2);
  } },
  snow: { bump: 1.6, draw: (field: GroundField) => {
    field.fill((u, v, i) => {
      const drift = field.fractal(u + field.at(u, v, 3) * 0.05, v * 1, 3, 3), wind = field.at(u + v * 0.0, v, 12) * 0.5 + 0.5, crust = field.fractal(u, v, 32, 3);
      field.heights[i] = Smooth.clamp01(0.5 + drift * 0.36 + wind * 0.06 + crust * 0.07);
      field.paint(i, mix([0.76, 0.82, 0.92], [0.96, 0.97, 0.99], 0.55 + drift * 0.6 + crust * 0.35));
      field.roughness[i] = 0.62 - (field.random() > 0.985 ? 0.35 : 0);
    });
  } },
  sand: { bump: 2, draw: (field: GroundField) => {
    field.fill((u, v, i) => {
      // Ripples as the wind makes them: long on one side, short on the other, that join and part.
      const bend = field.fractal(u, v, 3, 3), phase = v * 22 + bend * 3.4 + field.at(u, v, 9) * 0.5, p = phase - Math.floor(phase), ripple = p < 0.7 ? step(0, 0.7, p) : 1 - step(0.7, 1, p);
      const strong = 0.35 + 0.65 * step(-0.35, 0.3, field.at(u, v, 4)), grain = field.random() - 0.5, big = field.fractal(u, v, 5, 2);
      field.heights[i] = Smooth.clamp01(0.3 + ripple * 0.34 * strong + big * 0.16 + grain * 0.05);
      field.paint(i, mix([0.6, 0.49, 0.34], [0.83, 0.73, 0.54], 0.55 + (ripple - 0.5) * 0.36 * strong + big * 0.4), 1 + grain * 0.17 - (grain > 0.488 ? 0.3 : 0));
    });
    GroundPieces.stones(field, { count: 60, radius: [0.002, 0.006], broken: 0.1, tall: 0.12, base: [0.4, 0.5], colors: [[0.6, 0.53, 0.43], [0.42, 0.37, 0.31], [0.78, 0.74, 0.66]] });
  } },
  gravel: { bump: 4.2, draw: (field: GroundField) => {
    earth(field, [0.2, 0.17, 0.14], [0.33, 0.29, 0.24], 0.1);
    GroundPieces.stones(field, { count: 6500, radius: [0.004, 0.009], broken: 0.55, tall: 0.24, base: [0.12, 0.34], colors: GREYS });
    GroundPieces.stones(field, { count: 1500, radius: [0.007, 0.019], broken: 0.45, tall: 0.36, base: [0.22, 0.46], colors: GREYS });
  } },
  forest: { bump: 3, draw: (field: GroundField) => {
    earth(field, [0.18, 0.135, 0.09], [0.31, 0.235, 0.16], 0.12);
    GroundPieces.leaves(field, { count: 5200, length: [0.012, 0.03], width: 0.06, base: [0.16, 0.42], colors: [[0.34, 0.23, 0.13], [0.42, 0.3, 0.17], [0.25, 0.17, 0.1]] });
    GroundPieces.leaves(field, { count: 2600, length: [0.012, 0.028], width: 0.62, base: [0.28, 0.72], colors: [[0.5, 0.34, 0.18], [0.58, 0.43, 0.24], [0.4, 0.25, 0.14], [0.54, 0.46, 0.27], [0.37, 0.3, 0.2], [0.44, 0.33, 0.22], [0.4, 0.4, 0.2]] });
    GroundPieces.leaves(field, { count: 46, length: [0.05, 0.12], width: 0.05, base: [0.6, 0.8], colors: [[0.25, 0.19, 0.14], [0.35, 0.29, 0.22]] });
  } },
  cobble: { bump: 5, draw: (field: GroundField) => {
    const cell = { edge: 0, id: 0 };
    earth(field, [0.2, 0.16, 0.12], [0.36, 0.3, 0.23], 0.1);
    field.fill((u, v, i) => {
      field.cell(u + field.at(u, v, 24) * 0.004, v + field.at(v, u, 24) * 0.004, 26, cell);
      const inside = step(0.07, 0.3, cell.edge), grain = field.fractal(u, v, 40, 3), worn = step(0.2, 0.7, cell.edge), sunk = field.at(u, v, 5) * 0.1;
      if (inside <= 0.02) return field.shade(i, 0.75);
      const h = 0.18 + inside * 0.38 + worn * 0.06 + cell.id * 0.14 + sunk + grain * 0.08;
      if (h <= field.heights[i]) return;
      field.heights[i] = Smooth.clamp01(h);
      field.paint(i, GREYS[Math.floor(cell.id * 5.999)], (0.72 + 0.34 * ((cell.id * 37.7) % 1)) * (0.6 + 0.4 * inside + worn * 0.08) * (1 + grain * 0.5));
      field.roughness[i] = 0.78 - worn * 0.1;
    });
  } },
} as const;
