// Moving values over time: a panel that slides in, a number that counts up.

/**
 * @typedef {'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'back' | 'bounce'} UiEase
 * @description Defines the type of easing function to be used for a tween animation.
 */
/**
 * @typedef {Record<string, number | UiTarget>} UiTarget
 * @description Defines the target values for an animation, where keys are field names and values are the target numbers or nested targets.
 */

/**
 * @typedef {object} Track
 * @property {Record<string, any>} object - The object being animated.
 * @property {string} field - The specific field name within the object to animate.
 * @property {number} from - The starting value of the field.
 * @property {number} to - The ending value of the field.
 */

/**
 * @typedef {object} Running
 * @property {Track[]} tracks - An array of tracks currently being animated.
 * @property {number} time - The current elapsed time of the tween.
 * @property {number} delay - The initial delay before the tween starts.
 * @property {number} duration - The total duration of the tween.
 * @property {(t: number) => number} ease - The easing function applied to the tween.
 * @property {(finished: boolean) => void} done - A callback function executed when the tween finishes or is stopped.
 */

/**
 * Manages and executes time-based animations (tweens) for objects.
 * It handles tracking multiple properties across multiple objects simultaneously.
 */
export class UiTweens {
  private running: Running[] = [];

  /**
   * Calculates the eased value (0 to 1) for a given time fraction.
   * @param {UiEase} ease - The easing function to use.
   * @param {number} t - The time fraction (should be between 0 and 1).
   * @returns {number} The eased value.
   */
  static ease(ease: UiEase, t: number): number {
    return EASES[ease](Math.min(1, Math.max(0, t)));
  }

  /**
   * Takes numbers of an object from what they are to others. Another movement
   * of the same numbers takes over from this one.
   * @param {object} object - The object whose properties are being animated.
   * @param {UiTarget} target - The target values for the animation.
   * @param {number} duration - The duration of the animation in seconds.
   * @param {UiEase} [ease='easeOut'] - How the animation speeds up and slows down.
   * @param {number} [delay=0] - Seconds to wait before the animation starts.
   * @returns {Promise<boolean>} A promise that resolves to true when the tween completes, or false if it is stopped early.
   */
  to(object: object, target: UiTarget, duration: number, ease: UiEase = 'easeOut', delay = 0): Promise<boolean> {
    const tracks = UiTweens.tracks(object as Record<string, any>, target);
    this.drop((t) => tracks.some((n) => n.object === t.object && n.field === t.field));
    return new Promise((done) => this.running.push({ tracks, time: 0, delay, duration: Math.max(0, duration), ease: EASES[ease], done }));
  }

  /**
   * Stops the movements of an object, where they are.
   * @param {object} object - The object whose animations should be stopped.
   */
  stop(object: object): void {
    const own = new Set<object>([object, ...Object.values(object).filter((v) => v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype)]);
    this.drop((t) => own.has(t.object));
  }

  /**
   * Updates all running tweens based on the elapsed time.
   * @param {number} elapsed - The time elapsed since the last update call.
   */
  update(elapsed: number): void {
    const ended: Running[] = [];
    for (const r of this.running) {
      const before = r.time;
      r.time += elapsed;
      if (r.time < r.delay) continue;
      // It starts from what the numbers are when the delay is over.
      if (before < r.delay) for (const t of r.tracks) t.from = t.object[t.field];
      const part = r.duration ? Math.min(1, (r.time - r.delay) / r.duration) : 1, k = r.ease(part);
      for (const t of r.tracks) t.object[t.field] = part === 1 ? t.to : t.from + (t.to - t.from) * k;
      if (part === 1) ended.push(r);
    }
    if (!ended.length) return;
    this.running = this.running.filter((r) => !ended.includes(r));
    for (const r of ended) r.done(true);
  }

  /**
   * Removes tracks from running tweens that match the provided condition.
   * @param {(t: Track) => boolean} which - A predicate function to determine which tracks to remove.
   * @private
   */
  private drop(which: (t: Track) => boolean): void {
    const stopped: Running[] = [];
    for (const r of this.running) {
      r.tracks = r.tracks.filter((t) => !which(t));
      if (!r.tracks.length) stopped.push(r);
    }
    this.running = this.running.filter((r) => !stopped.includes(r));
    for (const r of stopped) r.done(false);
  }

  /**
   * Recursively extracts all individual tracks required to animate the target properties.
   * @param {Record<string, any>} object - The object being animated (used for initial 'from' values).
   * @param {UiTarget} target - The target definition.
   * @returns {Track[]} An array of individual track definitions.
   * @private
   */
  private static tracks(object: Record<string, any>, target: UiTarget): Track[] {
    return Object.entries(target).flatMap(([field, to]) =>
      typeof to === 'number' ? [{ object, field, from: object[field] as number, to }] : UiTweens.tracks(object[field], to));
  }
}
