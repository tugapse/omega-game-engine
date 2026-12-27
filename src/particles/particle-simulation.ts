// The particles of a system through time, with no drawing in it. It goes in
// steps of a sixtieth of a second, whatever the frame rate, so the same seed
// gives the same particles everywhere.
import { mat3, mat4, vec3 } from 'gl-matrix';
import { Color } from '../core/color';
import { SeededRandom } from '../core/seeded-random';
import { EmissionShape } from './emission-shape';
import { ParticleBuffer } from './particle-buffer';
import { ParticleEmitter } from './particle-emitter';
import { ParticleNoise } from './particle-noise';
import { ParticleSettings, ParticleSpace } from './particle-settings';
import { ParticleValue, ParticleValues } from './particle-value';

/** Seconds of a step. */
export const PARTICLE_STEP = 1 / 60;
/** The most steps a frame takes: after a longer one the particles go slower, not at once. */
const MOST_STEPS = 15;
const EARTH = 9.81, RADIANS = Math.PI / 180;

/** What particles asked for by a script are born with, in place of the system's. */
export interface ParticleEmitOptions {
  /** Where, in the world. */
  position?: ArrayLike<number>;
  /** Metres a second, in the world. */
  velocity?: ArrayLike<number>;
  color?: Color;
  size?: number;
  /** Seconds. */
  life?: number;
}

const wind = vec3.create(), at = vec3.create(), way = vec3.create(), pull = vec3.create(), place = mat4.create(), turn = mat3.create(), back = mat4.create();

export class ParticleSimulation {
  buffer: ParticleBuffer;
  /** Seconds since the last whole step: what is drawn is that much ahead. */
  ahead = 0;
  private _random: () => number;
  private _emitter: ParticleEmitter;
  private _stopped = false;
  private readonly _last = vec3.create();
  private _placed = false;
  /** Seconds since the start, for the noise, and where in it this system is: two do not move alike. */
  private _clock = 0;
  private _noiseAt = 0;
  private _blown = false;

  constructor(private readonly _settings: ParticleSettings) {
    this.buffer = new ParticleBuffer(ParticleSimulation.room(_settings));
    this._random = Math.random;
    this._emitter = new ParticleEmitter(_settings, this._random);
  }

  /** Whether more are still to be born. */
  get emitting(): boolean {
    return !this._stopped && !this._emitter.done;
  }

  /** Seconds into the round. */
  get time(): number {
    return this._emitter.time;
  }

  /** Back to the start, with nothing alive. */
  restart(matrix: mat4): void {
    const s = this._settings;
    if (this.buffer.capacity === ParticleSimulation.room(s)) this.buffer.count = 0;
    else this.buffer = new ParticleBuffer(ParticleSimulation.room(s));
    this._random = SeededRandom.create(s.seed || Math.floor(Math.random() * 0xffffffff));
    this._noiseAt = this._random() * 200;
    this._clock = 0;
    this._emitter = new ParticleEmitter(s, this._random);
    this._stopped = false;
    this.ahead = 0;
    this._placed = false;
    if (s.prewarm && s.loop) this.skip(s.duration + Math.max(s.delay, 0), matrix);
  }

  /** No more are born; those alive live on. */
  stop(): void {
    this._stopped = true;
  }

  /** Goes on by a frame. True if anything may have changed. */
  advance(seconds: number, matrix: mat4): boolean {
    this.ahead += seconds;
    const due = Math.floor(this.ahead / PARTICLE_STEP + 1e-4), steps = Math.min(due, MOST_STEPS);
    this.ahead = Math.max(this.ahead - due * PARTICLE_STEP, 0);
    this.run(steps, matrix);
    return this.buffer.count > 0 || steps > 0;
  }

  /** Goes on by any time at once, standing still: to start in the middle, or to look at a moment. */
  skip(seconds: number, matrix: mat4): void {
    this.run(Math.round(seconds / PARTICLE_STEP), matrix);
  }

  /**
   * Makes particles now.
   * @returns How many there was room for.
   */
  emit(count: number, matrix: mat4, options: ParticleEmitOptions = {}): number {
    this.fit();
    mat4.copy(place, matrix);
    mat3.fromMat4(turn, place);
    ParticleSimulation.unscale(turn);
    for (let i = 0; i < count; i++) if (!this.bear(0, options)) return i;
    return count;
  }

  private run(steps: number, matrix: mat4): void {
    this.fit();
    const to: vec3 = [matrix[12], matrix[13], matrix[14]];
    if (!this._placed) vec3.copy(this._last, to);
    this._placed = true;
    if (!steps) return;
    const moved = vec3.distance(this._last, to) / steps;
    mat4.copy(place, matrix);
    mat3.fromMat4(turn, matrix);
    ParticleSimulation.unscale(turn);
    this.findPull();
    for (let i = 1; i <= steps; i++) {
      this.live();
      const born = this._stopped ? 0 : this._emitter.step(PARTICLE_STEP, moved);
      // Between where the entity was and where it is, and through the step: not all in one spot.
      for (let j = 0; j < born; j++) {
        const part = (j + 0.5) / born, k = (i - 1 + part) / steps;
        for (let c = 0; c < 3; c++) place[12 + c] = this._last[c] + (to[c] - this._last[c]) * k;
        if (!this.bear((1 - part) * PARTICLE_STEP)) break;
      }
    }
    vec3.copy(this._last, to);
  }

  /** A step of those alive. */
  private live(): void {
    const b = this.buffer, dt = PARTICLE_STEP, keep = Math.exp(-Math.max(this._settings.forces.drag, 0) * dt);
    const gx = pull[0] * dt, gy = pull[1] * dt, gz = pull[2] * dt;
    for (let i = b.count - 1; i >= 0; i--) if ((b.age[i] += dt) >= b.life[i]) b.remove(i);
    this._clock += dt;
    this.blow();
    for (let i = 0, n = b.count; i < n; i++) {
      const vx = (b.vx[i] = (b.vx[i] + gx) * keep), vy = (b.vy[i] = (b.vy[i] + gy) * keep), vz = (b.vz[i] = (b.vz[i] + gz) * keep);
      b.x[i] += (vx + b.windX[i]) * dt;
      b.y[i] += (vy + b.windY[i]) * dt;
      b.z[i] += (vz + b.windZ[i]) * dt;
    }
  }

  /** The noise where each of them is. */
  private blow(): void {
    const b = this.buffer, { noise, shape } = this._settings, n = b.count;
    if (!noise.enabled) {
      if (this._blown) for (const field of [b.windX, b.windY, b.windZ]) field.fill(0);
      this._blown = false;
      return;
    }
    this._blown = true;
    const per = 1 / Math.max(noise.size, 0.01), drift = this._clock * noise.speed, from = this._noiseAt, { strength } = noise, deep = shape.flat ? 0 : strength;
    for (let i = 0; i < n; i++) {
      ParticleNoise.at(b.x[i] * per + from, b.y[i] * per - drift, b.z[i] * per + from + drift * 0.7, wind);
      b.windX[i] = wind[0] * strength;
      b.windY[i] = wind[1] * strength;
      b.windZ[i] = wind[2] * deep;
    }
  }

  /** One more, `age` seconds old already. False when there is no room. */
  private bear(age: number, options: ParticleEmitOptions = {}): boolean {
    const b = this.buffer, i = b.add();
    if (i < 0) return false;
    const { start, shape, space } = this._settings, random = this._random, now = this._emitter.progress;
    const value = (v: ParticleValue) => ParticleValues.at(v, now, random());
    EmissionShape.sample(shape, random, at, way);
    const speed = value(start.speed), inWorld = space === ParticleSpace.World;
    vec3.scale(way, way, speed);
    if (inWorld) {
      vec3.transformMat4(at, at, place);
      vec3.transformMat3(way, way, turn);
    }
    if (options.position) this.enter(options.position, at, inWorld, false);
    if (options.velocity) this.enter(options.velocity, way, inWorld, true);
    b.x[i] = at[0] + way[0] * age;
    b.y[i] = at[1] + way[1] * age;
    b.z[i] = at[2] + way[2] * age;
    b.vx[i] = way[0];
    b.vy[i] = way[1];
    b.vz[i] = way[2];
    b.windX[i] = b.windY[i] = b.windZ[i] = 0;
    b.age[i] = age;
    b.life[i] = Math.max(value(start.life), PARTICLE_STEP);
    b.size[i] = value(start.size);
    b.turnX[i] = value(start.turnX) * RADIANS;
    b.turnY[i] = value(start.turnY) * RADIANS;
    b.turnZ[i] = value(start.turnZ) * RADIANS;
    b.spinX[i] = value(start.spinX) * RADIANS;
    b.spinY[i] = value(start.spinY) * RADIANS;
    b.spinZ[i] = value(start.spinZ) * RADIANS;
    b.chance[i] = random();
    b.pick[i] = random();
    if (options.life !== undefined) b.life[i] = Math.max(options.life, PARTICLE_STEP);
    if (options.size !== undefined) b.size[i] = options.size;
    const one = options.color ?? start.color, other = !options.color && start.twoColors ? start.color2 : one, mix = random();
    b.r[i] = one.r + (other.r - one.r) * mix;
    b.g[i] = one.g + (other.g - one.g) * mix;
    b.b[i] = one.b + (other.b - one.b) * mix;
    b.a[i] = one.a + (other.a - one.a) * mix;
    return true;
  }

  /** Something given in the world, in the space of the particles. */
  private enter(from: ArrayLike<number>, out: vec3, inWorld: boolean, direction: boolean): void {
    vec3.set(out, from[0], from[1], from[2]);
    if (inWorld) return;
    if (direction) vec3.transformMat3(out, out, mat3.transpose(unturn, turn));
    else if (mat4.invert(back, place)) vec3.transformMat4(out, out, back);
  }

  /** Gravity and the steady push, in the space of the particles. */
  private findPull(): void {
    const { forces, space } = this._settings;
    vec3.set(pull, 0, -EARTH * forces.gravity, 0);
    if (space === ParticleSpace.Local) vec3.transformMat3(pull, pull, mat3.transpose(unturn, turn));
    pull[0] += forces.push.x;
    pull[1] += forces.push.y;
    pull[2] += forces.push.z;
  }

  /** Follows a change of how many there can be. */
  private fit(): void {
    const room = ParticleSimulation.room(this._settings);
    if (room !== this.buffer.capacity) this.buffer = this.buffer.resized(room);
  }

  private static room(settings: ParticleSettings): number {
    return Math.min(Math.max(Math.floor(settings.maxParticles) || 0, 1), 100_000);
  }

  /** Leaves only the turn of a matrix. */
  private static unscale(m: mat3): void {
    for (let c = 0; c < 9; c += 3) {
      const long = Math.hypot(m[c], m[c + 1], m[c + 2]) || 1;
      m[c] /= long;
      m[c + 1] /= long;
      m[c + 2] /= long;
    }
  }
}

const unturn = mat3.create();
