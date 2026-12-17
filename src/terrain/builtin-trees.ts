import { vec2, vec3 } from 'gl-matrix';
import { Color } from '../core/color';
import { MeshData } from '../core/mesh';
import { LitMaterial } from '../materials/lit-material';
import { LathePrimitive } from '../primitives/lathe-primitive';
import { SpherePrimitive } from '../primitives/sphere-primitive';
import { VegetationSpecies, MeshPlacement } from './terrain-vegetation';

/** The engine's own trees. */
export class BuiltinTrees {
  /**
   * Copies of a mesh, each placed, merged into one mesh; normals follow the scale.
   * @param part The base mesh data.
   * @param places An array of placements for this mesh part.
   * @returns A new MeshData containing all merged and transformed geometry.
   */
  static merge(part: MeshData, places: MeshPlacement[]): MeshData {
    const v: vec3[] = [], n: vec3[] = [], uv: vec2[] = [], idx: number[] = [];
    for (const { at, scale, turn } of places) {
      const base = v.length, cs = Math.cos(turn), sn = Math.sin(turn);
      part.vertices.forEach((p, i) => {
        const x = p[0] * scale[0], z = p[2] * scale[2];
        v.push([x * cs - z * sn + at[0], p[1] * scale[1] + at[1], x * sn + z * cs + at[2]]);
        const q = part.normals[i] ?? [0, 1, 0];
        const nx = q[0] / scale[0], ny = q[1] / scale[1], nz = q[2] / scale[2], l = Math.hypot(nx, ny, nz) || 1;
        n.push([(nx * cs - nz * sn) / l, ny / l, (nx * sn + nz * cs) / l]);
        uv.push(part.uvs[i] ?? [0, 0]);
      });
      for (const i of part.indices) idx.push(base + i);
    }
    const m = new MeshData(v, n, uv, idx);
    m.providedNormals = true;
    return m;
  }

  /**
   * Low trees in plant units (height 1, crown radius 1), a trunk and a crown
   * each: a pine (a tiered cone) or a broadleaf (a round crown).
   * @param kind The type of tree ('pine' or 'broadleaf').
   * @returns An object containing the merged MeshData for the trunk and crown.
   */
  static parts(kind: 'pine' | 'broadleaf'): { trunk: MeshData; crown: MeshData } {
    const trunk = new LathePrimitive([[0.6, 1], [1, 0]], 6);
    if (kind === 'pine') {
      const cone = new LathePrimitive([[0, 1], [0.42, 0.68], [0.26, 0.68], [0.72, 0.38], [0.46, 0.38], [1, 0.04], [0, 0]], 8);
      return {
        trunk: BuiltinTrees.merge(trunk, [{ at: [0, -0.05, 0], scale: [0.13, 0.35, 0.13], turn: 0 }]),
        crown: BuiltinTrees.merge(cone, [{ at: [0, 0.16, 0], scale: [1, 0.84, 1], turn: 0 }]),
      };
    }
    return {
      trunk: BuiltinTrees.merge(trunk, [{ at: [0, -0.05, 0], scale: [0.11, 0.47, 0.11], turn: 0 }]),
      crown: BuiltinTrees.merge(new SpherePrimitive(1, 8, 6), [{ at: [0, 0.64, 0], scale: [1, 0.36, 1], turn: 0 }]),
    };
  }

  /**
   * Pines and broadleaves on layer `grass` (0, the first, by default):
   * broadleaves (in two greens) low down, pines higher up, meeting around 14 m.
   * @param grass The layer index to apply these species to.
   * @returns An array of configured VegetationSpecies.
   */
  static species(grass = 0): VegetationSpecies[] {
    const bark = BuiltinTrees.material(0.36, 0.25, 0.16);
    const pine = BuiltinTrees.parts('pine'), broad = BuiltinTrees.parts('broadleaf');
    return [
      {
        name: 'Pine', layers: [grass], heights: [14, 100000], fade: 10, height: 10, radius: 2.3, trunk: 0.3,
        parts: [{ mesh: pine.trunk, materials: [bark] }, { mesh: pine.crown, materials: [BuiltinTrees.material(0.11, 0.27, 0.15)] }],
      },
      {
        name: 'Broadleaf', layers: [grass], heights: [-100000, 14], fade: 10, variants: 2, height: 7.5, radius: 3, trunk: 0.33,
        parts: [{ mesh: broad.trunk, materials: [bark] }, { mesh: broad.crown, materials: [BuiltinTrees.material(0.24, 0.44, 0.15), BuiltinTrees.material(0.33, 0.5, 0.17)] }],
      },
    ];
  }

  /**
   * Creates a simple, uniform LitMaterial.
   * @param r Red component.
   * @param g Green component.
   * @param b Blue component.
   * @returns A configured LitMaterial instance.
   */
  private static material(r: number, g: number, b: number): LitMaterial {
    const m = new LitMaterial();
    m.color = new Color(r, g, b, 1);
    m.specularStrength = 0.04;
    m.roughness = 0.95;
    return m;
  }
}
