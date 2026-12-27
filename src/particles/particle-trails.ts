// The way each particle came, as a few points a second: what the ribbons behind
// them are drawn from. A trail has a place of its own, so it can stay after its
// particle is gone.
import { vec3 } from 'gl-matrix';
import { InstanceLayout } from '../core/render/instancing';
import { ColorGradient } from './color-gradient';
import { ParticleBuffer } from './particle-buffer';
import { ParticleSettings, ParticleTrailSettings } from './particle-settings';
import { PARTICLE_STEP as STEP } from './particle-step';
import { ParticleValues } from './particle-value';

/** The numbers of a point: its place and width (below 0 in the first of each ribbon), its way and how far along it is, its colour. */
const FLOATS = 12;
/** The most trails there are at once. */
const MOST = 8192;

/** A piece of a ribbon between two points, one after the other in the same buffer. */
export const TRAIL_PIECES: InstanceLayout = { floats: FLOATS, attributes: ['a_fromA', 'a_fromB', 'a_fromC', 'a_toA', 'a_toB', 'a_toC'] };

enum Place { Free, Followed, Left }

export class ParticleTrails {
  /** What `write` wrote: `points` of them. */
  data = new Float32Array(0);
  points = 0;
  /** The most points a trail keeps. */
  private _ring = 0;
  private _key = '';
  private _x = new Float32Array(0);
  private _y = this._x;
  private _z = this._x;
  private _time = this._x;
  /** Where the newest point of each is, and how many it has. */
  private _head = new Uint16Array(0);
  private _count = this._head;
  private _state = new Uint8Array(0);
  /** Size and colour of the particle, as they were last. */
  private _size = this._x;
  private _color = this._x;
  private _free: number[] = [];
  /** No trail in use is at or after this one. */
  private _end = 0;
  private _clock = 0;
  /** The colours along the life of the particles, and those along the trails. */
  private readonly _aged = new Float32Array(ColorGradient.STEPS * 4);
  private readonly _along = new Float32Array(ColorGradient.STEPS * 4);

  /** Whether there is any, with or without its particle. */
  get any(): boolean {
    return this._free.length < this._state.length;
  }

  /** Forgets them all. */
  clear(): void {
    this._key = '';
    this._state = new Uint8Array(0);
    this._free = [];
    this.points = this._end = 0;
  }

  /** A particle was born. */
  begin(b: ParticleBuffer, i: number): void {
    const t = this._free.pop() ?? -1;
    b.trail[i] = t;
    if (t < 0) return;
    this._state[t] = Place.Followed;
    this._head[t] = this._count[t] = 0;
    this._end = Math.max(this._end, t + 1);
    this.put(t, b.x[i], b.y[i], b.z[i]);
  }

  /** A particle dies. */
  end(b: ParticleBuffer, i: number, s: ParticleSettings): void {
    const t = b.trail[i];
    if (t < 0 || !this._state.length) return;
    if (!s.trails.outlive) return this.drop(t);
    this.put(t, b.x[i], b.y[i], b.z[i]);
    this.note(b, i, t, s);
    this._state[t] = Place.Left;
  }

  /** Goes on by a step, after the particles moved. */
  step(b: ParticleBuffer, s: ParticleSettings): void {
    const { trails } = s;
    if (!trails.enabled) {
      if (this._key) this.clear();
      return;
    }
    this.fit(b, trails);
    if (!this.any) this._clock = this._end = 0;
    this._clock += STEP;
    this.readColors(s);
    const long = Math.max(trails.life, STEP), apart = long / (this._ring - 3) - 1e-4;
    for (let i = 0; i < b.count; i++) {
      const t = b.trail[i];
      if (t >= 0 && this._clock - this._time[t * this._ring + this._head[t]] >= apart) this.put(t, b.x[i], b.y[i], b.z[i]);
    }
    for (let t = 0; t < this._end; t++) if (this._state[t] === Place.Left && this._clock - this._time[t * this._ring + this._head[t]] >= long) this.drop(t);
  }

  /** Room for them, made anew when what they need changes. */
  private fit(b: ParticleBuffer, trails: ParticleTrailSettings): void {
    const points = Math.min(Math.max(Math.floor(trails.points) || 0, 2), 64), key = `${points},${b.capacity}`;
    if (key === this._key) return;
    // Some more than there are particles, for those left behind.
    const n = Math.min(Math.ceil(b.capacity * 1.5), MOST), ring = points + 2, all = n * ring;
    this._key = key;
    this._ring = ring;
    [this._x, this._y, this._z, this._time] = [new Float32Array(all), new Float32Array(all), new Float32Array(all), new Float32Array(all)];
    this._head = new Uint16Array(n);
    this._count = new Uint16Array(n);
    this._state = new Uint8Array(n);
    this._size = new Float32Array(n);
    this._color = new Float32Array(n * 4);
    this._free = Array.from({ length: n }, (_, k) => n - 1 - k);
    this._end = this._clock = 0;
    for (let i = 0; i < b.count; i++) this.begin(b, i);
  }

  private put(t: number, x: number, y: number, z: number): void {
    const head = this._count[t] ? (this._head[t] + 1) % this._ring : 0, k = t * this._ring + head;
    this._head[t] = head;
    this._count[t] = Math.min(this._count[t] + 1, this._ring);
    this._x[k] = x;
    this._y[k] = y;
    this._z[k] = z;
    this._time[k] = this._clock;
  }

  private drop(t: number): void {
    this._state[t] = Place.Free;
    this._free.push(t);
  }

  private readColors(s: ParticleSettings): void {
    if (s.colorOverLife.enabled) ColorGradient.table(s.colorOverLife.gradient, this._aged);
  }

  /** How big its particle is now, and its colour. */
  private note(b: ParticleBuffer, i: number, t: number, s: ParticleSettings): void {
    const part = Math.min(b.age[i] / b.life[i], 1), fades = s.colorOverLife.enabled, c = Math.round(part * (ColorGradient.STEPS - 1)) * 4, k = t * 4;
    this._size[t] = b.size[i] * (s.sizeOverLife.enabled ? ParticleValues.at(s.sizeOverLife.size, part, b.chance[i]) : 1);
    this._color[k] = b.r[i] * (fades ? this._aged[c] : 1);
    this._color[k + 1] = b.g[i] * (fades ? this._aged[c + 1] : 1);
    this._color[k + 2] = b.b[i] * (fades ? this._aged[c + 2] : 1);
    this._color[k + 3] = b.a[i] * (fades ? this._aged[c + 3] : 1);
  }

  /**
   * Writes the points of all of them (`TRAIL_PIECES`), each from its particle back.
   * @param ahead Seconds the particles are drawn ahead of their last step.
   */
  write(b: ParticleBuffer, s: ParticleSettings, ahead: number): void {
    this.points = 0;
    if (!this.any) return;
    const { trails } = s, room = (b.count + this._end) * (this._ring + 1) * FLOATS;
    if (this.data.length < room) this.data = new Float32Array(room);
    this.readColors(s);
    for (let i = 0; i < b.count; i++) if (b.trail[i] >= 0) this.note(b, i, b.trail[i], s);
    ColorGradient.table(trails.gradient, this._along);
    for (let i = 0; i < b.count; i++) {
      if (b.trail[i] < 0) continue;
      this.add(b.x[i] + (b.vx[i] + b.windX[i]) * ahead, b.y[i] + (b.vy[i] + b.windY[i]) * ahead, b.z[i] + (b.vz[i] + b.windZ[i]) * ahead, 0);
      this.ribbon(b.trail[i], trails, ahead, b.chance[i]);
    }
    for (let t = 0; t < this._end; t++) if (this._state[t] === Place.Left) this.ribbon(t, trails, ahead, 0);
    this.aim();
  }

  /** The points of one, its own particle's first when it was added already. */
  private ribbon(t: number, trails: ParticleTrailSettings, ahead: number, chance: number): void {
    const long = Math.max(trails.life, STEP), first = this._state[t] === Place.Followed ? this.points - 1 : this.points, ring = this._ring, base = t * ring;
    for (let n = 0, k = base + this._head[t]; n < this._count[t]; n++) {
      const part = (this._clock + ahead - this._time[k]) / long;
      if (part < 1) this.add(this._x[k], this._y[k], this._z[k], Math.max(part, 0));
      else {
        // It ends between two points: at a jump from one to the other its end would twitch.
        const last = (this.points - 1) * FLOATS, d = this.data;
        if (this.points > first) {
          const from = d[last + 7], cut = (1 - from) / Math.max(part - from, 1e-6);
          this.add(d[last] + (this._x[k] - d[last]) * cut, d[last + 1] + (this._y[k] - d[last + 1]) * cut, d[last + 2] + (this._z[k] - d[last + 2]) * cut, 1);
        }
        break;
      }
      k = k === base ? base + ring - 1 : k - 1;
    }
    for (let p = first; p < this.points; p++) {
      const o = p * FLOATS, along = this.data[o + 7], c = Math.round(along * (ColorGradient.STEPS - 1)) * 4;
      const wide = Math.abs(this._size[t] * ParticleValues.at(trails.width, along, chance));
      this.data[o + 3] = p === first ? -wide - 1e-9 : wide;
      for (let n = 0; n < 4; n++) this.data[o + 8 + n] = this._color[t * 4 + n] * this._along[c + n];
    }
  }

  private add(x: number, y: number, z: number, along: number): void {
    const o = this.points++ * FLOATS, d = this.data;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 7] = along;
  }

  /** Which way each point goes: between the one before it and the one after, so that the pieces meet without a gap. */
  private aim(): void {
    const d = this.data;
    for (let p = 0; p < this.points; p++) {
      const o = p * FLOATS, a = d[o + 3] < 0 ? o : o - FLOATS, z = p + 1 < this.points && d[o + FLOATS + 3] >= 0 ? o + FLOATS : o;
      for (let c = 0; c < 3; c++) d[o + 4 + c] = d[a + c] - d[z + c];
    }
  }

  /** Makes a box hold what was written. Returns the widest point. */
  hold(least: vec3, most: vec3): number {
    let wide = 0;
    for (let p = 0, d = this.data; p < this.points; p++) {
      const o = p * FLOATS;
      for (let c = 0; c < 3; c++) {
        const at = d[o + c];
        if (at < least[c]) least[c] = at;
        if (at > most[c]) most[c] = at;
      }
      wide = Math.max(wide, Math.abs(d[o + 3]));
    }
    return wide;
  }
}
