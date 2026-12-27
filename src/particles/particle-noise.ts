// A smooth wind that turns every way from place to place: what makes smoke
// curl and dust wander. Three numbers from -1 to 1 at each point of space,
// read between the corners of a grid of random ones that repeats every 256.
import { SeededRandom } from '../core/seeded-random';

const SIDE = 256, MASK = SIDE - 1;
const turns = new Uint8Array(SIDE * 2), windX = new Float32Array(SIDE), windY = new Float32Array(SIDE), windZ = new Float32Array(SIDE);
{
  const random = SeededRandom.create(20261);
  const order = Array.from({ length: SIDE }, (_, i) => i);
  for (let i = MASK; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < SIDE; i++) {
    turns[i] = turns[i + SIDE] = order[i];
    windX[i] = random() * 2 - 1;
    windY[i] = random() * 2 - 1;
    windZ[i] = random() * 2 - 1;
  }
}

export class ParticleNoise {
  /** The wind at a point, written to `out`. Neighbouring points, a unit apart or less, have much the same. */
  static at(x: number, y: number, z: number, out: { [n: number]: number }): void {
    const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
    let u = x - x0, v = y - y0, w = z - z0;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    w = w * w * (3 - 2 * w);
    let sx = 0, sy = 0, sz = 0;
    for (let i = 0; i < 2; i++) {
      const row = turns[(x0 + i) & MASK], ku = i ? u : 1 - u;
      for (let j = 0; j < 2; j++) {
        const column = turns[row + ((y0 + j) & MASK)], kv = ku * (j ? v : 1 - v);
        const near = turns[column + (z0 & MASK)], far = turns[column + ((z0 + 1) & MASK)], a = kv * (1 - w), b = kv * w;
        sx += windX[near] * a + windX[far] * b;
        sy += windY[near] * a + windY[far] * b;
        sz += windZ[near] * a + windZ[far] * b;
      }
    }
    out[0] = sx;
    out[1] = sy;
    out[2] = sz;
  }
}
