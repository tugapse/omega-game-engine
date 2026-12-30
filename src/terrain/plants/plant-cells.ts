// A chunk's plants cut into square cells: what is culled, and takes a level of
// detail, together. Within a cell each look's plants are in a fixed random
// order, so drawing the first ones thins them evenly.
import { INSTANCE_FLOATS } from '../../core/render/instancing';
import { Box, Boxes } from '../../core/spatial';
import { PlantGroup, PlantGroups } from './plant-group';

/** A cell's side (m). */
export const PLANT_CELL = 32;

/** The same for trees: their meshes are heavy, so fewer of them should be drawn finer than their own distance asks for. */
export const TREE_CELL = 12;

/** How far the wind can push a plant out of its still shape (m). */
const SWAY = 1;

/** One plant, packed (Instancing.pack), and its look. */
export interface PackedPlant {
  group: PlantGroup;
  data: Float32Array;
}

/** The plants on one square of ground. */
export interface PlantCell {
  /** Never used twice, so a list of them tells whether anything changed. */
  readonly id: number;
  /** Around its plants, in the terrain's space. */
  readonly box: Box;
  readonly parts: readonly { group: PlantGroup; data: Float32Array; count: number }[];
}

let lastId = 0;

/** Cutting plants into cells. */
export class PlantCells {
  /**
   * The cells of some plants.
   * @param plants The plants, in the terrain's space.
   * @param size A cell's side (m).
   */
  static cut(plants: readonly PackedPlant[], size = PLANT_CELL): PlantCell[] {
    const byCell = new Map<string, Map<PlantGroup, Float32Array[]>>();
    for (const { group, data } of plants) {
      const key = `${Math.floor(data[0] / size)},${Math.floor(data[2] / size)}`;
      let groups = byCell.get(key);
      if (!groups) byCell.set(key, (groups = new Map()));
      const list = groups.get(group);
      if (list) list.push(data); else groups.set(group, [data]);
    }
    const reach = new Map<PlantGroup, number>();
    return [...byCell.values()].map((groups) => {
      const box = Boxes.empty();
      const parts = [...groups].map(([group, list]) => {
        let r = reach.get(group);
        if (r === undefined) reach.set(group, (r = PlantGroups.reach(group)));
        list.sort((a, b) => PlantCells.order(a) - PlantCells.order(b));
        const data = new Float32Array(list.length * INSTANCE_FLOATS);
        list.forEach((p, i) => {
          data.set(p, i * INSTANCE_FLOATS);
          const d = r! * Math.max(Math.abs(p[4]), Math.abs(p[5])) + SWAY;
          Boxes.include(box, [p[0] - d, p[1] - d, p[2] - d, p[0] + d, p[1] + d, p[2] + d]);
        });
        return { group, data, count: list.length };
      });
      return { id: ++lastId, box, parts };
    });
  }

  /** A number from 0 to 1 that depends only on where a plant is. */
  private static order(p: Float32Array): number {
    const n = Math.sin(p[0] * 12.9898 + p[2] * 78.233) * 43758.5453;
    return n - Math.floor(n);
  }
}
