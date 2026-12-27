// When particles are born: so many a second, for every metre moved, and in bursts.
import { EngineQuality } from '../core/render/engine-quality';
import { ParticleEmission, ParticleSettings } from './particle-settings';
import { ParticleValues } from './particle-value';

export class ParticleEmitter {
  /** Seconds into the round. Below 0 while it waits for the delay. */
  time = 0;
  /** The last round ended: no more are born. */
  done = false;
  /** What is left of a particle, by time and by distance. */
  private _owed = 0;
  private _owedByMetre = 0;

  constructor(private readonly _settings: ParticleSettings, private readonly _random: () => number) {
    this.time = -Math.max(_settings.delay, 0);
  }

  /** How far into the round, 0 to 1. */
  get progress(): number {
    return Math.min(Math.max(this.time / this.length, 0), 1);
  }

  private get length(): number {
    return Math.max(this._settings.duration, 0.01);
  }

  /**
   * Goes on by a step and tells how many are born in it.
   * @param moved Metres the entity moved meanwhile.
   */
  step(seconds: number, moved: number): number {
    if (this.done) return 0;
    const { emission, loop } = this._settings, from = this.time, sum = from + seconds;
    // The end of the delay is 0 itself, whatever the many small sums made of it.
    const to = Math.abs(sum) < 1e-6 ? 0 : sum;
    this.time = to;
    if (to <= 0) return 0;
    let born = this.bursts(emission, from, Math.min(to, this.length));
    const density = ParticleEmitter.density;
    this._owed += Math.max(ParticleValues.at(emission.rate, this.progress, this._random()), 0) * seconds * density;
    this._owedByMetre += Math.max(emission.perMetre, 0) * moved * density;
    if (to >= this.length) {
      if (loop) {
        this.time = (to - this.length) % this.length;
        born += this.bursts(emission, 0, this.time);
      } else this.done = true;
    }
    // Sixty times a sixtieth is a little less than one.
    const steady = Math.floor(this._owed + 1e-6), byMetre = Math.floor(this._owedByMetre + 1e-6);
    this._owed -= steady;
    this._owedByMetre -= byMetre;
    return born + steady + byMetre;
  }

  /** How many are born of those the system asks for (`QualityOverrides.particleDensity`). */
  private static get density(): number {
    return EngineQuality.scale(1, 'particleDensity');
  }

  /** Those of the bursts from one time up to another, without it. */
  private bursts(emission: ParticleEmission, from: number, to: number): number {
    const density = ParticleEmitter.density;
    let born = 0;
    // The first step starts on or before 0, and a burst at 0 is in it.
    for (const burst of emission.bursts) for (let i = 0; i < Math.max(burst.cycles, 1); i++) {
      const at = burst.time + i * Math.max(burst.interval, 0);
      if (at < Math.max(from, 0) || at >= to) continue;
      const count = Math.max(Math.round(ParticleValues.at(burst.count, this.progress, this._random())), 0);
      // An explosion of a few is still one.
      if (count && density > 0) born += Math.max(Math.round(count * density), 1);
    }
    return born;
  }
}
