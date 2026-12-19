// What interface elements tell the scripts: a button was clicked, a value changed.

/** A list of functions called when something happens. */
export class UiEvent<T = void> {
  private readonly listeners = new Set<(value: T) => void>();

  /**
   * Calls a function every time it happens.
   * @param listener The function.
   * @returns Stops calling it.
   */
  subscribe(listener: (value: T) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Tells the listeners. One that fails does not stop the others. */
  emit(value: T): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(value);
      } catch (error) {
        console.error('[ui] a listener failed', error);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
