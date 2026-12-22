import type { AudioBus } from './audio-engine';
import type { AudioFilter } from './filters';
import type { SpatialSettings } from './spatial';

/**
 * Everything that decides how a sound leaves its place. An emitter is one of these; the fields may change while it plays.
 * @interface
 */
export interface EmissionSettings extends SpatialSettings {
  /** 0 to 2. */
  volume: number;
  /** Speed and tone: 2 = twice as fast, one octave up. */
  pitch: number;
  loop: boolean;
  /** The category whose volume it obeys. */
  bus: AudioBus;
  /** How much goes to the reverb every emitter shares, 0 to 1. */
  reverb: number;
  filters: AudioFilter[];
}

/**
 * Options of one playback, on top of its emitter's settings.
 * @interface
 */
export interface PlayOptions {
  /** Multiplies the emitter's volume. */
  volume?: number;
  /** Multiplies the emitter's pitch. */
  pitch?: number;
  /** Instead of the emitter's `loop`. */
  loop?: boolean;
  /** Called when the sound reaches its end (not when it is stopped). */
  onEnded?: () => void;
}

/**
 * Options of a sound without an emitter (`Sound.play`, `Sound.playAt`).
 * @interface
 */
export interface LooseSoundOptions extends Partial<EmissionSettings>, Pick<PlayOptions, 'onEnded'> {}

/**
 * An emitter's settings.
 * @class
 */
export class Emission {
  /**
   * The settings of an emitter nobody touched.
   * @returns {EmissionSettings} The default settings for an emitter.
   */
  static defaults(): EmissionSettings {
    return {
      volume: 1, pitch: 1, loop: false, bus: 'sfx', reverb: 0, filters: [],
      spatial: 1, minDistance: 1, maxDistance: 50, rolloff: 'natural',
      cone: false, coneInner: 60, coneOuter: 120, coneVolume: 0.2,
    };
  }
}