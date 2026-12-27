// Which picture of a sheet each particle shows.
import { ParticleFramePlay, ParticleFrames } from './particle-settings';

export class ParticleSheet {
  /** How many pictures the sheet has. */
  static count(f: ParticleFrames): number {
    return Math.max(Math.floor(f.columns), 1) * Math.max(Math.floor(f.rows), 1);
  }

  /**
   * The picture a particle shows; the part after the point is how much of the next one there is in it.
   * @param age Seconds since it was born.
   * @param part How much of its life went by, 0 to 1.
   * @param pick Its own number, 0 to 1.
   */
  static frame(f: ParticleFrames, count: number, age: number, part: number, pick: number): number {
    if (count < 2) return 0;
    if (f.play === ParticleFramePlay.Chance) return Math.min(Math.floor(pick * count), count - 1);
    if (f.play === ParticleFramePlay.Rate) return Math.max(age * f.rate, 0) % count;
    const at = Math.max(part * f.cycles, 0) * count;
    // The last round ends on the last picture: it does not turn back into the first.
    return at >= f.cycles * count - 1 ? count - 1 : at % count;
  }
}
