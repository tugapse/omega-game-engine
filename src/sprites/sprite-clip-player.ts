import type { SpriteClip } from './sprite-animator-behaviour';

/** The time and frame of one sprite clip being played, without an entity (pure, testable). */
export class SpriteClipPlayer {
  clip: SpriteClip | null = null;
  private time = 0;
  private shown = -1;

  start(clip: SpriteClip): void {
    this.clip = clip;
    this.time = 0;
    this.shown = -1;
  }

  stop(): void {
    this.clip = null;
  }

  /** Index into the clip's frames at the current time. */
  get step(): number {
    const clip = this.clip;
    if (!clip || !clip.frames.length) return -1;
    const n = clip.frames.length;
    const raw = Math.floor(this.time * Math.max(0, clip.fps));
    return clip.loop ? raw % n : Math.min(raw, n - 1);
  }

  /** The sheet frame to show now, or null with no clip. */
  get frame(): number | null {
    const step = this.step;
    return step < 0 ? null : this.clip!.frames[step];
  }

  get finished(): boolean {
    const clip = this.clip;
    return !!clip && !clip.loop && Math.floor(this.time * clip.fps) >= clip.frames.length - 1;
  }

  /** Moves the time on; true when the frame shown changes. */
  advance(dt: number): boolean {
    if (!this.clip) return false;
    this.time += Math.max(0, dt);
    const step = this.step;
    if (step === this.shown) return false;
    this.shown = step;
    return true;
  }

  /** A clip from saved data, with sane numbers. */
  static readClip(data: any): SpriteClip {
    return {
      name: String(data?.name ?? 'Clip'),
      frames: Array.isArray(data?.frames) ? data.frames.map((f: unknown) => Math.max(0, Math.floor(Number(f) || 0))) : [0],
      fps: Number(data?.fps ?? 10) || 10,
      loop: data?.loop !== false,
    };
  }
}
