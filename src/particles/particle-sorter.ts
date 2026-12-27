// The particles from the furthest to the nearest, for images drawn over one
// another. In drawers by distance: a pass over them, however many there are.
import { ParticleBuffer } from './particle-buffer';

const DRAWERS = 4096;
const starts = new Uint32Array(DRAWERS + 1);

export class ParticleSorter {
  private _order = new Uint32Array(0);
  private _keys = new Uint16Array(0);
  private _far = new Float32Array(0);

  /** Their places in the buffer by age, the oldest first (or last). */
  sortByAge(b: ParticleBuffer, oldestFirst: boolean): Uint32Array {
    if (this._order.length < b.capacity) this._order = new Uint32Array(b.capacity);
    const order = this._order.subarray(0, b.count), way = oldestFirst ? -1 : 1;
    for (let i = 0; i < b.count; i++) order[i] = i;
    return order.sort((one, other) => way * (b.age[one] - b.age[other]));
  }

  /** Their places in the buffer, the furthest from a point first. */
  sort(b: ParticleBuffer, x: number, y: number, z: number): Uint32Array {
    const n = b.count;
    if (this._order.length < n) this._order = new Uint32Array(b.capacity);
    if (this._keys.length < n) {
      this._keys = new Uint16Array(b.capacity);
      this._far = new Float32Array(b.capacity);
    }
    const order = this._order, keys = this._keys, far = this._far;
    let near = Infinity, most = 0;
    for (let i = 0; i < n; i++) {
      const dx = b.x[i] - x, dy = b.y[i] - y, dz = b.z[i] - z, d = (far[i] = Math.sqrt(dx * dx + dy * dy + dz * dz));
      if (d < near) near = d;
      if (d > most) most = d;
    }
    const scale = most > near ? (DRAWERS - 1) / (most - near) : 0;
    starts.fill(0);
    for (let i = 0; i < n; i++) {
      keys[i] = (most - far[i]) * scale;
      starts[keys[i] + 1]++;
    }
    for (let i = 0; i < DRAWERS; i++) starts[i + 1] += starts[i];
    for (let i = 0; i < n; i++) order[starts[keys[i]]++] = i;
    return order;
  }
}
