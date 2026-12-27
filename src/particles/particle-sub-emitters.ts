// Particles that make others: at some moments of theirs, a system in an entity
// under this one is asked for some, where they are.
import { vec3 } from 'gl-matrix';
import { ParticleMoment, ParticleSubEmitter } from './particle-settings';
import type { ParticleEmitOptions, ParticleListener, ParticleSimulation } from './particle-simulation';
import { PARTICLE_STEP } from './particle-step';
import { ParticleValue, ParticleValueMode, ParticleValues } from './particle-value';

/** A system that another one asks for particles. */
export interface ParticleReceiver {
  /** Makes some, as `emit`. `settle` comes after the last of a frame. */
  receive(count: number, options: ParticleEmitOptions): void;
  settle(): void;
  restart(): void;
  /** Goes on by a step at once, when the one that asks does. */
  follow(): void;
  readonly count: number;
}

const position = vec3.create(), velocity = vec3.create(), origin = vec3.create(), push = vec3.create(), tint = vec3.create();

export class ParticleSubEmitters<T extends ParticleReceiver = ParticleReceiver> implements ParticleListener {
  private _rows: { row: ParticleSubEmitter; to: T }[] = [];
  private _moments = 0;

  /**
   * @param _simulation Whose particles they are.
   * @param _find The system in the first entity of a name under this one.
   */
  constructor(private readonly _simulation: () => ParticleSimulation, private readonly _find: (entity: string) => T | null) {}

  get any(): boolean {
    return this._rows.length > 0;
  }

  /** Whether some of what they made is still there. */
  get alive(): boolean {
    return this._rows.some(({ to }) => to.count > 0);
  }

  asks(system: T): boolean {
    return this._rows.some(({ to }) => to === system);
  }

  /** Follows the list, and the entities as they are now. */
  sync(rows: readonly ParticleSubEmitter[]): void {
    if (!rows.length && !this._rows.length) return;
    this._rows = [];
    this._moments = 0;
    for (const row of rows) {
      const to = row.entity ? this._find(row.entity) : null;
      if (!to) continue;
      this._rows.push({ row, to });
      this._moments |= 1 << row.when;
    }
  }

  restart(): void {
    for (const { to } of this._rows) to.restart();
  }

  settle(): void {
    for (const { to } of this._rows) to.settle();
  }

  /** The others go on by a step too: one asked for by two rows only once. */
  readonly follow = (): void => {
    this._rows.forEach(({ to }, n) => {
      if (this._rows.findIndex((r) => r.to === to) === n) to.follow();
    });
  };

  wants(when: ParticleMoment): boolean {
    return (this._moments & (1 << when)) !== 0;
  }

  happened(when: ParticleMoment, i: number): void {
    if (!this.wants(when)) return;
    const simulation = this._simulation(), { buffer: b } = simulation;
    simulation.toWorld(i, position, velocity);
    for (const { row, to } of this._rows) {
      if (row.when !== when) continue;
      const count = when === ParticleMoment.Life ? ParticleSubEmitters.along(row.count, b.age[i], b.life[i], b.chance[i], b.pick[i]) : ParticleSubEmitters.many(row.count, b.age[i] / b.life[i], simulation);
      if (count <= 0) continue;
      vec3.scale(push, velocity, row.speed);
      const options: ParticleEmitOptions = { origin, push, tint: row.color ? vec3.set(tint, b.r[i], b.g[i], b.b[i]) : undefined };
      if (when !== ParticleMoment.Life) {
        vec3.copy(origin, position);
        to.receive(count, options);
        continue;
      }
      // Along the way of the step, not all in one spot.
      for (let n = 0; n < count; n++) to.receive(1, { ...options, origin: vec3.scaleAndAdd(origin, position, velocity, (-PARTICLE_STEP * n) / count) });
    }
  }

  private static many(value: ParticleValue, part: number, simulation: ParticleSimulation): number {
    return Math.round(ParticleValues.at(value, Math.min(part, 1), value.mode === ParticleValueMode.Constant ? 0 : simulation.chance()));
  }

  /** How many of so many a second fall in the last step. `from` keeps particles of the same age apart. */
  private static along(value: ParticleValue, age: number, life: number, chance: number, from: number): number {
    const rate = Math.max(ParticleValues.at(value, Math.min(age / life, 1), chance), 0);
    return Math.floor(rate * age + from) - Math.floor(rate * Math.max(age - PARTICLE_STEP, 0) + from);
  }
}
