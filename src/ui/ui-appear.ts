/**
 * Defines the behavior for an element appearing on screen.
 * This class controls how an element transitions from hidden to visible,
 * supporting fade, slide, or growth effects.
 */
// How an element comes in when it is shown: it fades, slides or grows. Hiding
// it and showing it again plays it again. While the scene is edited it is
// always as it ends.
import { UiBehaviour } from './ui-behaviour';
import type { UiPoint } from './ui-rect';
import { UiEase, UiTweens } from './ui-tween';

/**
 * Implements the appearance animation behavior for a UI element.
 * It manages the transition from an initial state (hidden/off-screen)
 * to its final visible state over a specified duration.
 */
export class UiAppear extends UiBehaviour {
  /**
   * Creates an instance of UiAppear.
   * @returns {UiAppear} A new instance of UiAppear.
   */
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

  /**
   * Gets the list of fields that should be saved when serializing the behavior.
   * @returns {readonly string[]} An array of field names to save.
   */
  override get savedFields(): readonly string[] {
    return ['duration', 'delay', 'ease', 'fade', 'offset', 'scale'];
  }

  /**
   * Calculates the current transformation state of the element at a given time.
   * @param time Seconds. The current time in the animation sequence.
   * @param frame The frame's number. Used to detect gaps in animation playback.
   * @returns {{ opacity: number; x: number; y: number; scale: number } | null} The calculated transformation properties, or null if the animation is complete.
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