/**
 * @fileoverview Provides a generic event emitter class for UI interactions.
 * This class allows components to subscribe to events (like button clicks or value changes)
 * and emit notifications to all registered listeners.
 */
// What interface elements tell the scripts: a button was clicked, a value changed.

/** A list of functions called when something happens. */
export class UiEvent<T = void> {
  private readonly listeners = new Set<(value: T) => void>();

  /**
   * Subscribes a listener function to receive notifications when the event is emitted.
   * @param listener The function to be called upon event emission.
   * @returns A function that, when called, unsubscribes the listener.
   */
  subscribe(listener: (value: T) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Notifies all subscribed listeners with the provided value.
   * If any listener throws an error, it is caught, logged, and does not prevent other listeners from executing.
   * @param value The data associated with the event.
   */
  emit(value: T): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(value);
      } catch (error) {
        console.error('[ui] a listener failed', error);
      }
    }
  }

  /**
   * Clears all registered listeners, effectively stopping all future notifications.
   */
  clear(): void {
    this.listeners.clear();
  }
}