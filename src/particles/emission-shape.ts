// Where a particle is born and which way it goes, in the entity's space: up is +Y.
import { vec3 } from 'gl-matrix';
import { ParticleShape, ParticleShapeType } from './particle-settings';

const TURN = Math.PI * 2;

export class EmissionShape {
  /**
   * Chooses a place and a direction.
   * @param random Numbers from 0 to 1.
   * @param at Where the place goes.
   * @param way Where the direction goes, one metre long.
   */
  static sample(shape: ParticleShape, random: () => number, at: vec3, way: vec3): void {
    vec3.set(at, 0, 0, 0);
    switch (shape.type) {
      case ParticleShapeType.Sphere:
      case ParticleShapeType.Hemisphere:
        EmissionShape.anywhere(shape.flat, random, way);
        if (shape.type === ParticleShapeType.Hemisphere) way[1] = Math.abs(way[1]);
        vec3.scale(at, way, shape.radius * (shape.surface ? 1 : shape.flat ? Math.sqrt(random()) : Math.cbrt(random())));
        break;
      case ParticleShapeType.Cone: {
        const away = shape.surface ? 1 : Math.sqrt(random()), around = random() * TURN;
        const x = Math.cos(around) * away, z = shape.flat ? 0 : Math.sin(around) * away, open = (Math.min(Math.max(shape.angle, 0), 90) * Math.PI) / 180;
        vec3.set(at, x * shape.radius, 0, z * shape.radius);
        // It opens from the middle, where they go straight up, to the edge.
        const lean = Math.hypot(x, z), side = lean ? Math.sin(open * lean) / lean : 0;
        vec3.set(way, x * side, Math.cos(open * lean), z * side);
        break;
      }
      case ParticleShapeType.Box: {
        const half = [shape.width / 2, shape.height / 2, shape.flat ? 0 : shape.depth / 2];
        for (let i = 0; i < 3; i++) at[i] = (random() * 2 - 1) * half[i];
        if (shape.surface) EmissionShape.toFace(half, random, at);
        vec3.set(way, 0, 1, 0);
        break;
      }
      case ParticleShapeType.Circle: {
        const around = random() * TURN, away = shape.radius * (shape.surface ? 1 : Math.sqrt(random())), c = Math.cos(around), s = Math.sin(around);
        vec3.set(way, c, shape.flat ? s : 0, shape.flat ? 0 : s);
        vec3.scale(at, way, away);
        break;
      }
      case ParticleShapeType.Edge:
        at[0] = (random() - 0.5) * shape.width;
        vec3.set(way, 0, 1, 0);
        break;
      default: EmissionShape.anywhere(shape.flat, random, way);
    }
    if (shape.randomness > 0) {
      EmissionShape.anywhere(shape.flat, random, other);
      vec3.lerp(way, way, other, Math.min(shape.randomness, 1));
      if (vec3.length(way) < 1e-4) vec3.copy(way, other);
      vec3.normalize(way, way);
    }
  }

  /** Any direction, all as likely. */
  private static anywhere(flat: boolean, random: () => number, out: vec3): void {
    const around = random() * TURN;
    if (flat) { vec3.set(out, Math.cos(around), Math.sin(around), 0); return; }
    const y = random() * 2 - 1, wide = Math.sqrt(1 - y * y);
    vec3.set(out, Math.cos(around) * wide, y, Math.sin(around) * wide);
  }

  /** Moves a place in a box to one of its faces, the larger ones more often. */
  private static toFace(half: number[], random: () => number, at: vec3): void {
    const [x, y, z] = half, areas = z ? [y * z, x * z, x * y] : [y, x, 0], side = random() < 0.5 ? -1 : 1;
    let pick = random() * (areas[0] + areas[1] + areas[2]), axis = 0;
    while (axis < 2 && pick >= areas[axis]) pick -= areas[axis++];
    at[axis] = half[axis] * side;
  }
}

const other = vec3.create();
