import { AudioFilter } from './audio-filter';
import { DistortionFilter } from './distortion-filter';
import { EchoFilter } from './echo-filter';
import { BandPassFilter, HighPassFilter, LowPassFilter } from './pass-filters';
import { ReverbFilter } from './reverb-filter';

/** Names of the ready-made filter lists. */
export type AudioFilterPreset = 'telephone' | 'radio' | 'underwater' | 'behindWall' | 'cave';

const make = <T extends AudioFilter>(filter: T, fields: Partial<T>): T => Object.assign(filter, fields);

const PRESETS: Record<AudioFilterPreset, () => AudioFilter[]> = {
  telephone: () => [
    make(new BandPassFilter(), { frequency: 1200, width: 2.2 }),
    make(new DistortionFilter(), { amount: 0.08 }),
  ],
  radio: () => [
    make(new HighPassFilter(), { frequency: 500, resonance: 3 }),
    make(new LowPassFilter(), { frequency: 3500, resonance: 2 }),
    make(new DistortionFilter(), { amount: 0.2 }),
  ],
  underwater: () => [
    make(new LowPassFilter(), { frequency: 450, resonance: 4 }),
    make(new ReverbFilter(), { duration: 1.2, decay: 2, mix: 0.25 }),
  ],
  behindWall: () => [make(new LowPassFilter(), { frequency: 600, resonance: 0 })],
  cave: () => [
    make(new EchoFilter(), { time: 0.22, feedback: 0.35, mix: 0.25 }),
    make(new ReverbFilter(), { duration: 3.5, decay: 2.5, mix: 0.45 }),
  ],
};

/** Every preset's name. */
export const AUDIO_FILTER_PRESETS = Object.keys(PRESETS) as AudioFilterPreset[];

/** Ready-made lists of filters. */
export class AudioFilterPresets {
  /** New filters for a preset, ready to put on an emitter or the listener. */
  static create(name: AudioFilterPreset): AudioFilter[] {
    return PRESETS[name]();
  }
}

