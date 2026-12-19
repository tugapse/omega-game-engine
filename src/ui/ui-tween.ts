// Moving values over time: a panel that slides in, a number that counts up.

export type UiEase = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'back' | 'bounce';

const EASES: Record<UiEase, (t: number) => number> = {
  linear: (t) => t,
  easeIn: (t) => t * t * t,
  easeOut: (t) => 1 - (1 - t) ** 3,
  easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  // Goes a little past its end and comes back.
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  bounce: (t) => {
    const k = 7.5625;
    if (t < 1 / 2.75) return k * t * t;
    if (t < 2 / 2.75) return k * (t - 1.5 / 2.75) ** 2 + 0.75;
    if (t < 2.5 / 2.75) return k * (t - 2.25 / 2.75) ** 2 + 0.9375;
    return k * (t - 2.625 / 2.75) ** 2 + 0.984375;
  },
};

/** Where an object's numbers go: `{ opacity: 0, position: { y: 40 } }`. */
export type UiTarget = { [field: string]: number | UiTarget };

interface Track { object: Record<string, any>; field: string; from: number; to: number }
interface Running { tracks: Track[]; time: number; delay: number; duration: number; ease: (t: number) => number; done: (finished: boolean) => void }

/** The movements of a canvas. */
export class UiTweens {
  private running: Running[] = [];

  /** An easing's value (0 to 1) at a part of its time. */
  static ease(ease: UiEase, t: number): number {
    return EASES[ease](Math.min(1, Math.max(0, t)));
  }

  /**
   * Takes numbers of an object from what they are to others. Another movement
   * of the same numbers takes over from this one.
   * @param object The object.
   * @param target Where its numbers go.
   * @param duration Seconds.
   * @param ease How it speeds up and slows down.
   * @param delay Seconds before it starts.
   * @returns True when it got there, false when it was stopped.
   */
  to(object: object, target: UiTarget, duration: number, ease: UiEase = 'easeOut', delay = 0): Promise<boolean> {
    const tracks = UiTweens.tracks(object as Record<string, any>, target);
    this.drop((t) => tracks.some((n) => n.object === t.object && n.field === t.field));
    return new Promise((done) => this.running.push({ tracks, time: 0, delay, duration: Math.max(0, duration), ease: EASES[ease], done }));
  }

  /** Stops the movements of an object, where they are. */
  stop(object: object): void {
    const own = new Set<object>([object, ...Object.values(object).filter((v) => v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype)]);
    this.drop((t) => own.has(t.object));
  }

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

  private drop(which: (t: Track) => boolean): void {
    const stopped: Running[] = [];
    for (const r of this.running) {
      r.tracks = r.tracks.filter((t) => !which(t));
      if (!r.tracks.length) stopped.push(r);
    }
    this.running = this.running.filter((r) => !stopped.includes(r));
    for (const r of stopped) r.done(false);
  }

  private static tracks(object: Record<string, any>, target: UiTarget): Track[] {
    return Object.entries(target).flatMap(([field, to]) =>
      typeof to === 'number' ? [{ object, field, from: object[field] as number, to }] : UiTweens.tracks(object[field], to));
  }
}
