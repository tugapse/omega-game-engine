// Linking a program holds up the page (in Firefox for up to half a second).
// While a loading screen is shown they are linked one a frame, so it goes on moving.
import { betweenFrames } from './between-frames';

/** Work that took longer than this (ms) is enough for a frame. */
const ENOUGH = 8;

/** Decides when programs are linked: at once, or one a frame. */
export class ProgramQueue {
  private static spreading = 0;
  private static running = false;
  private static readonly waiting: (() => void)[] = [];

  /** Whether they are linked one a frame. */
  static get spread(): boolean {
    return ProgramQueue.spreading > 0;
  }

  /** From now on they are linked one a frame, until `end` was called as many times. */
  static begin(): void {
    ProgramQueue.spreading++;
  }

  /** Those still waiting are linked at once when nobody else asked for them one a frame. */
  static end(): void {
    ProgramQueue.spreading = Math.max(0, ProgramQueue.spreading - 1);
    if (!ProgramQueue.spread) for (const link of ProgramQueue.waiting.splice(0)) link();
  }

  /**
   * Links a program when its turn comes.
   * @param link Does it. Quick ones (a program that is there already) share a frame.
   */
  static run<T>(link: () => T): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const turn = () => {
        try {
          resolve(link());
        } catch (error) {
          reject(error);
        }
      };
      if (!ProgramQueue.spread) return turn();
      ProgramQueue.waiting.push(turn);
      void ProgramQueue.work();
    });
  }

  private static async work(): Promise<void> {
    if (ProgramQueue.running) return;
    ProgramQueue.running = true;
    while (ProgramQueue.waiting.length) {
      await betweenFrames();
      const start = performance.now();
      while (ProgramQueue.waiting.length && performance.now() - start < ENOUGH) ProgramQueue.waiting.shift()!();
    }
    ProgramQueue.running = false;
  }
}
