// What the engine is still loading or getting ready, whoever asked for it: a
// loading screen waits for it, and shows how far it is.

/** How much was asked for, and how much of it is here. */
export interface LoadingCount {
  readonly started: number;
  readonly done: number;
}

/** Counts the work going on: files, textures, fonts, shaders. */
export class LoadingWork {
  private static started = 0;
  private static done = 0;
  private static steps = 0;

  /**
   * Counts something until it ends, well or not.
   * @param work The work.
   * @returns The same promise.
   */
  static track<T>(work: Promise<T>): Promise<T> {
    LoadingWork.started++;
    const end = () => { LoadingWork.done++; };
    work.then(end, end);
    return work;
  }

  /** Something drawn is not whole yet, and goes on in the next frame (characters, reflections). */
  static goesOn(): void {
    LoadingWork.steps++;
  }

  /** Grows each time `goesOn` is called. */
  static get unfinished(): number {
    return LoadingWork.steps;
  }

  /** How many are still going on. */
  static get pending(): number {
    return LoadingWork.started - LoadingWork.done;
  }

  /** What was counted since the page opened. */
  static count(): LoadingCount {
    return { started: LoadingWork.started, done: LoadingWork.done };
  }
}
