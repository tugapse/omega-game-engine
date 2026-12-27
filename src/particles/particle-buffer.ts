// The live particles, a typed array for each of their numbers. The first
// `count` places are in use: when one dies, the last takes its place.

const FIELDS = [
  'x', 'y', 'z', 'vx', 'vy', 'vz', 'windX', 'windY', 'windZ', 'age', 'life', 'size', 'chance', 'pick',
  'turnX', 'turnY', 'turnZ', 'spinX', 'spinY', 'spinZ', 'r', 'g', 'b', 'a',
  'planeX', 'planeY', 'planeZ', 'planeAt', 'clear', 'trail',
] as const;
type Field = (typeof FIELDS)[number];

export class ParticleBuffer implements Record<Field, Float32Array> {
  /** Where they are (m), in the space they are simulated in. */
  readonly x!: Float32Array;
  readonly y!: Float32Array;
  readonly z!: Float32Array;
  /** Metres a second. */
  readonly vx!: Float32Array;
  readonly vy!: Float32Array;
  readonly vz!: Float32Array;
  /** What the noise adds to it: it carries them, and does not build up. */
  readonly windX!: Float32Array;
  readonly windY!: Float32Array;
  readonly windZ!: Float32Array;
  /** Seconds since they were born, and those they last. */
  readonly age!: Float32Array;
  readonly life!: Float32Array;
  readonly size!: Float32Array;
  /** A number of their own, 0 to 1, for what is chosen by chance along their life. */
  readonly chance!: Float32Array;
  /** Another, for which model or picture they are. */
  readonly pick!: Float32Array;
  /** Their turn when born and how it changes (radians, and radians a second). */
  readonly turnX!: Float32Array;
  readonly turnY!: Float32Array;
  readonly turnZ!: Float32Array;
  readonly spinX!: Float32Array;
  readonly spinY!: Float32Array;
  readonly spinZ!: Float32Array;
  readonly r!: Float32Array;
  readonly g!: Float32Array;
  readonly b!: Float32Array;
  readonly a!: Float32Array;
  /** What is in their way (`ParticleCollision`): the way it faces, all 0 for nothing, and how far along it is. */
  readonly planeX!: Float32Array;
  readonly planeY!: Float32Array;
  readonly planeZ!: Float32Array;
  readonly planeAt!: Float32Array;
  /** Seconds until they look ahead again. */
  readonly clear!: Float32Array;
  /** Which of `ParticleTrails` is theirs, or -1. */
  readonly trail!: Float32Array;
  count = 0;
  private readonly _all: Float32Array[];

  constructor(readonly capacity: number) {
    this._all = FIELDS.map((name) => ((this as Record<Field, Float32Array>)[name] = new Float32Array(capacity)));
  }

  /** A place for one more, or -1 when it is full. */
  add(): number {
    return this.count < this.capacity ? this.count++ : -1;
  }

  /** Removes one: the last takes its place. */
  remove(i: number): void {
    const last = --this.count;
    if (i !== last) for (const field of this._all) field[i] = field[last];
  }

  /** The same particles, as many as fit, with room for another number of them. */
  resized(capacity: number): ParticleBuffer {
    const out = new ParticleBuffer(capacity);
    out.count = Math.min(this.count, capacity);
    this._all.forEach((field, n) => out._all[n].set(field.subarray(0, out.count)));
    return out;
  }
}
