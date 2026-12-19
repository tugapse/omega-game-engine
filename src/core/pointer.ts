/** One position of a pointer, in CSS pixels relative to the canvas, at a time in ms. */
export interface PointerSample {
  x: number;
  y: number;
  time: number;
}

/** A finger, pen or mouse button held on the canvas. */
export interface PointerState {
  id: number;
  /** "mouse", "touch" or "pen". */
  type: string;
  x: number;
  y: number;
  startX: number;
  startY: number;
  startTime: number;
  /** Recent samples, oldest first (the last {@link Pointer.historyMs} ms). */
  history: PointerSample[];
  /** It went down on the interface (UiCanvas): the game should ignore it until it goes up. */
  overUi: boolean;
}

/** What sees the pointer before the game does: the interface. */
export interface PointerRouter {
  /** A pointer went down. True: it is the interface's. */
  down(pointer: PointerState): boolean;
  move(pointer: PointerState): void;
  up(pointer: PointerState, cancelled: boolean): void;
  /** The mouse moved with no button down; null: it left the canvas. */
  hover(position: { x: number; y: number } | null): void;
  /** The wheel turned. True: something in the interface slid. */
  wheel(x: number, y: number, deltaX: number, deltaY: number): boolean;
}

/**
 * Listener function executed when a pointer event occurs.
 * @param pointer The current state of the pointer.
 */
export type PointerListener = (pointer: PointerState) => void;

/**
 * Touch, pen and mouse input through pointer events, fed by the engine's
 * InputManager. Keeps every pointer held on the canvas, with a short history
 * of positions to measure gestures (a swipe's speed and direction).
 */
export class Pointer {
  /** How long the history keeps samples, in ms. */
  static historyMs = 250;
  /** Pointers held now, by id. */
  static readonly active = new Map<number, PointerState>();
  /** The interface, once there is one. */
  static router: PointerRouter | null = null;

  /** Whether the interface has one of the pointers. */
  static get overUi(): boolean {
    for (const pointer of this.active.values()) if (pointer.overUi) return true;
    return false;
  }

  private static readonly downListeners = new Set<PointerListener>();
  private static readonly moveListeners = new Set<PointerListener>();
  private static readonly upListeners = new Set<PointerListener>();

  /**
   * The first pointer still held, if any.
   * @returns {PointerState | undefined} The primary pointer state, or undefined if none are active.
   */
  static get primary(): PointerState | undefined {
    return this.active.values().next().value;
  }

  /**
   * Registers a listener to be called when a pointer goes down.
   * @param listener The callback function to execute on pointer down.
   * @returns {() => void} A function that unsubscribes the provided listener.
   */
  static onDown(listener: PointerListener): () => void {
    this.downListeners.add(listener);
    return () => this.downListeners.delete(listener);
  }

  /**
   * Registers a listener to be called when a pointer moves.
   * @param listener The callback function to execute on pointer move.
   * @returns {() => void} A function that unsubscribes the provided listener.
   */
  static onMove(listener: PointerListener): () => void {
    this.moveListeners.add(listener);
    return () => this.moveListeners.delete(listener);
  }

  /**
   * Registers a listener to be called when a pointer is lifted or cancelled.
   * @param listener The callback function to execute on pointer up.
   * @returns {() => void} A function that unsubscribes the provided listener.
   */
  static onUp(listener: PointerListener): () => void {
    this.upListeners.add(listener);
    return () => this.upListeners.delete(listener);
  }

  /**
   * Velocity in CSS pixels per second over the last `windowMs` of the pointer's
   * history (y grows downwards). Zero with fewer than two samples.
   * @param pointer The pointer state to calculate velocity for.
   * @param windowMs The time window in milliseconds to consider for velocity calculation. Defaults to 100ms.
   * @returns {{x: number; y: number}} The calculated velocity vector.
   */
  static velocity(pointer: PointerState, windowMs = 100): { x: number; y: number } {
    const h = pointer.history;
    if (h.length < 2) return { x: 0, y: 0 };
    const last = h[h.length - 1];
    let first = h[h.length - 2];
    for (let i = h.length - 2; i >= 0 && last.time - h[i].time <= windowMs; i--) first = h[i];
    const dt = (last.time - first.time) / 1000;
    if (dt <= 0) return { x: 0, y: 0 };
    return { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt };
  }

  /**
   * @internal Called by the InputManager (and tests).
   * Initializes a new pointer state and notifies all 'down' listeners.
   * @param id Unique identifier for the pointer.
   * @param type The type of the pointer ("mouse", "touch", or "pen").
   * @param x The initial X coordinate.
   * @param y The initial Y coordinate.
   * @param time The time of the event.
   */
  static _down(id: number, type: string, x: number, y: number, time: number): void {
    const state: PointerState = { id, type, x, y, startX: x, startY: y, startTime: time, history: [{ x, y, time }], overUi: false };
    this.active.set(id, state);
    state.overUi = this.router?.down(state) ?? false;
    for (const l of this.downListeners) l(state);
  }

  /**
   * @internal Updates the position of an active pointer and notifies all 'move' listeners.
   * @param id Unique identifier for the pointer.
   * @param x The new X coordinate.
   * @param y The new Y coordinate.
   * @param time The time of the event.
   */
  static _move(id: number, x: number, y: number, time: number): void {
    const state = this.active.get(id);
    if (!state) return;
    state.x = x;
    state.y = y;
    state.history.push({ x, y, time });
    while (state.history.length > 2 && time - state.history[0].time > this.historyMs) state.history.shift();
    if (state.overUi) this.router?.move(state);
    for (const l of this.moveListeners) l(state);
  }

  /**
   * @internal Finalizes a pointer event, notifies all 'up' listeners, and removes the pointer from active tracking.
   * @param id Unique identifier for the pointer.
   * @param x The final X coordinate.
   * @param y The final Y coordinate.
   * @param time The time of the event.
   * @param cancelled The browser took the pointer away: nothing was clicked.
   */
  static _up(id: number, x: number, y: number, time: number, cancelled = false): void {
    const state = this.active.get(id);
    if (!state) return;
    this._move(id, x, y, time);
    if (state.overUi) this.router?.up(state, cancelled);
    this.active.delete(id);
    for (const l of this.upListeners) l(state);
  }
}