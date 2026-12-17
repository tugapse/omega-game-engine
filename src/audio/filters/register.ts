import { ObjectInstanciator } from '../../core/object-instanciator';
import { ClassType } from '../../enums/class-type.enum';
import type { AudioFilter } from './audio-filter';
import { DistortionFilter } from './distortion-filter';
import { EchoFilter } from './echo-filter';
import { BandPassFilter, HighPassFilter, LowPassFilter } from './pass-filters';
import { ReverbFilter } from './reverb-filter';

/** The engine's filters, known by name to the scenes' files. */
export class AudioFilterRegistry {
  /** Makes the engine's filters known, so that scenes can load them and the editor can list them. */
  static registerAll(): void {
    const add = (name: string, instanciate: () => AudioFilter, description: string) =>
      ObjectInstanciator.addDependency(name, instanciate, { name, type: ClassType.AudioFilter, path: 'Audio/Filters', description });
    add('LowPassFilter', LowPassFilter.instanciate, 'Takes the highs away: behind a wall, under water.');
    add('HighPassFilter', HighPassFilter.instanciate, 'Takes the lows away: a small speaker.');
    add('BandPassFilter', BandPassFilter.instanciate, 'Keeps only what is around a frequency: a telephone, an intercom.');
    add('EchoFilter', EchoFilter.instanciate, 'Repeats the sound, quieter each time.');
    add('ReverbFilter', ReverbFilter.instanciate, 'Puts the sound in a room of its own.');
    add('DistortionFilter', DistortionFilter.instanciate, 'Crushes the wave: a broken megaphone.');
  }
}

