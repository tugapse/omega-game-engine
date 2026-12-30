// The meshes grass is drawn with: a tuft of thin blades at each level of detail,
// and a patch of short ones for the ground between tufts. The levels keep fewer
// blades, wider, so that from afar the grass covers as much. Pure.
import { vec2, vec3 } from 'gl-matrix';
import { MeshData } from '../../core/mesh';
import { SeededRandom } from '../../core/seeded-random';
import type { GrassTuftOptions } from '../grass-tiles';

/** A level of detail of a tuft. */
export interface BladeLevel {
  /** Metres it is drawn up to, where grass reaches 60 m. */
  to: number;
  /** The share of the blades it keeps, how much wider they are, and the most pieces of each. */
  share: number;
  wider: number;
  segments: number;
}

export const BLADE_LEVELS: readonly BladeLevel[] = [
  { to: 9, share: 1, wider: 1, segments: 3 },
  { to: 24, share: 0.6, wider: 1.7, segments: 2 },
  { to: Infinity, share: 0.36, wider: 3.2, segments: 1 },
];

/** A patch of the carpet: metres across, blades, and a blade's height and width (m). */
export const CARPET_PATCH = { reach: 0.3, blades: 22, height: 0.13, blade: 0.016 };

/** One blade, in the mesh's units. */
interface Blade { x: number; z: number; turn: number; facing: number; lean: number; droop: number; height: number; half: number; segments: number }

/** Builds a mesh a blade at a time. uv: the blade's number and the place across it in u, 0 at the foot to 1 at the tip in v. */
class BladeMesh {
  private readonly v: vec3[] = [];
  private readonly n: vec3[] = [];
  private readonly uv: vec2[] = [];
  private readonly idx: number[] = [];
  private blades = 0;

  add(b: Blade): void {
    const fx = Math.cos(b.facing), fz = Math.sin(b.facing), dx = Math.cos(b.turn), dz = Math.sin(b.turn), first = this.v.length, id = this.blades++;
    for (let k = 0; k <= b.segments; k++) {
      const t = k / b.segments, out = b.lean * t * t * (1 + b.droop * 0.6);
      const x = b.x + dx * out, z = b.z + dz * out, y = b.height * t * (1 - b.droop * 0.5 * t * t);
      if (k === b.segments) { this.vertex(x, y, z, 0, id + 0.5, 1, fx, fz); break; }
      const w = b.half * BladeMesh.profile(t);
      this.vertex(x - fx * w, y, z - fz * w, -1, id + 0.04, t, fx, fz);
      this.vertex(x + fx * w, y, z + fz * w, 1, id + 0.96, t, fx, fz);
    }
    for (let k = 0; k < b.segments - 1; k++) {
      const i = first + k * 2;
      this.idx.push(i, i + 1, i + 3, i, i + 3, i + 2);
    }
    const last = first + (b.segments - 1) * 2;
    this.idx.push(last, last + 1, last + 2);
  }

  data(): MeshData {
    const m = new MeshData(this.v, this.n, this.uv, this.idx);
    m.providedNormals = true;
    m.sharesBuffers = true;
    return m;
  }

  /** The normals lean up, to be lit as the ground is, and apart at the sides, as on a folded blade. */
  private vertex(x: number, y: number, z: number, side: number, u: number, v: number, fx: number, fz: number): void {
    const nx = -fz * 0.35 + fx * side * 0.4, nz = fx * 0.35 + fz * side * 0.4, l = Math.hypot(nx, 1, nz);
    this.v.push([x, y, z]);
    this.n.push([nx / l, 1 / l, nz / l]);
    this.uv.push([u, v]);
  }

  /** Widest a third of the way up, then to a point. */
  private static profile(t: number): number {
    return t < 0.35 ? 0.8 + (0.2 * t) / 0.35 : 1 - Math.pow((t - 0.35) / 0.65, 1.6);
  }
}

export class GrassBlades {
  /**
   * The share of the tufts drawn at a distance: all in front of the camera, and
   * then fewer the further, so that they look as close together on the screen.
   */
  static share(distance: number, radius: number): number {
    if (distance >= radius) return 0;
    const k = radius / 60;
    return Math.max(0.2, 1 / (1 + Math.max(0, distance - 6 * k) / (15 * k)));
  }

  /**
   * A tuft in tuft units (1 is its height, and its width from the middle).
   * @param tuft Its shape; `bladeWidth` is not used.
   * @param half Half a blade's width, in tuft units.
   * @param level The level of detail.
   */
  static tuft(tuft: Required<GrassTuftOptions>, half: number, level: BladeLevel): MeshData {
    const mesh = new BladeMesh(), random = SeededRandom.create(tuft.seed);
    const all = Math.max(1, Math.round(tuft.blades)), kept = Math.max(1, Math.round(all * level.share));
    const segments = Math.min(level.segments, Math.max(1, Math.round(tuft.segments)));
    for (let b = 0; b < all; b++) {
      // Every blade draws its numbers: a level's blades stand where the finer one's do.
      const r = [random(), random(), random(), random(), random(), random()];
      if (b >= kept) continue;
      // Turned by the golden angle: the first few already go all round.
      const turn = b * 2.39996 + r[0] * 0.8, away = tuft.spread * Math.sqrt((b * 0.618 + r[1] * 0.4) % 1);
      mesh.add({
        x: Math.cos(turn) * away, z: Math.sin(turn) * away, turn: turn + (r[2] - 0.5) * 1.4, facing: turn + Math.PI / 2 + (r[3] - 0.5) * 1.6,
        lean: tuft.lean * (0.3 + r[4] * 0.7), droop: tuft.droop, height: 1 - tuft.heightVariation * r[5], half: half * level.wider * (0.75 + r[3] * 0.5), segments,
      });
    }
    return mesh.data();
  }

  /** A patch of the carpet: 1 is its height, and its reach from the middle. */
  static carpet(seed = 5): MeshData {
    const mesh = new BladeMesh(), random = SeededRandom.create(seed), { reach, blades, blade } = CARPET_PATCH;
    for (let b = 0; b < blades; b++) {
      const at = b * 2.39996 + random() * 0.6, away = Math.sqrt((b + random()) / blades), turn = random() * Math.PI * 2;
      mesh.add({
        x: Math.cos(at) * away, z: Math.sin(at) * away, turn, facing: turn + Math.PI / 2 + (random() - 0.5) * 1.2,
        lean: 0.12 + random() * 0.25, droop: 0, height: 0.45 + random() * 0.55, half: (blade / 2 / reach) * (0.8 + random() * 0.5), segments: 1,
      });
    }
    return mesh.data();
  }
}
