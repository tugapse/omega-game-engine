/**
 * An event a behaviour announces and others listen to, with a typed value.
 * `on` returns the function that stops listening, which `own` takes, so a
 * listener goes away with the behaviour that added it:
 *
 * ```ts
 * readonly onLap = new Signal<number>();
 * // elsewhere, in onStart:
 * this.own(race.onLap.on((lap) => this.showLap(lap)));
 * ```
 */
export class Signal<T = void> {
  private readonly _listeners = new Set<(value: T) => void>();

  /**
   * Calls `listener` every time the signal is emitted.
   * @returns A function that stops it.
   */
  on(listener: (value: T) => void): () => void {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  /** As `on`, for the next emit only. */
  once(listener: (value: T) => void): () => void {
    const off = this.on((value) => {
      off();
      listener(value);
    });
    return off;
  }

  /** Calls every listener with `value`; one added or removed meanwhile counts from the next emit. */
  emit(value: T): void {
    for (const listener of [...this._listeners]) listener(value);
  }

  /** How many listen now. */
  get listeners(): number {
    return this._listeners.size;
  }

  /** Stops every listener. */
  clear(): void {
    this._listeners.clear();
  }
}
