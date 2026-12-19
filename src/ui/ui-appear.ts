// How an element comes in when it is shown: it fades, slides or grows. Hiding
// it and showing it again plays it again. While the scene is edited it is
// always as it ends.
import { UiBehaviour } from './ui-behaviour';
import type { UiPoint } from './ui-rect';
import { UiEase, UiTweens } from './ui-tween';

export class UiAppear extends UiBehaviour {
  static override instanciate(): UiAppear {
    return new UiAppear();
  }

  protected override _className = 'UiAppear';

  duration = 0.3;
  delay = 0;
  ease: UiEase = 'easeOut';
  /** It fades in. */
  fade = true;
  /** Where it comes from, from its place. */
  offset: UiPoint = { x: 0, y: 24 };
  /** The scale it starts with. */
  scale = 1;

  private _start = -1;
  private _seen = -1;

  override get savedFields(): readonly string[] {
    return ['duration', 'delay', 'ease', 'fade', 'offset', 'scale'];
  }

  /**
   * How far it is from its place at a time; null: it is there.
   * @param time Seconds.
   * @param frame The frame's number: a gap means it was hidden meanwhile.
   */
  at(time: number, frame: number): { opacity: number; x: number; y: number; scale: number } | null {
    if (this._seen < 0 || frame - this._seen > 2) this._start = time;
    this._seen = frame;
    const t = this.duration > 0 ? (time - this._start - this.delay) / this.duration : 1;
    if (t >= 1) return null;
    const left = 1 - UiTweens.ease(this.ease, t);
    return {
      opacity: this.fade ? Math.min(1, Math.max(0, t) * 1.5) : 1,
      x: this.offset.x * left, y: this.offset.y * left, scale: 1 + (this.scale - 1) * left,
    };
  }
}
