/**
 * @fileoverview Implements a visual progress bar component for UI elements.
 * This class manages the visual representation and smooth transition of a value
 * between a minimum (0) and a maximum (1) within a defined track.
 */
// A bar that shows how much there is of something: life, ammunition, loading.
import { Color } from '../core/color';
import { UiElement } from './ui-element';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';

/**
 * Represents a progress bar UI element.
 * It visually displays a value relative to a maximum, supporting smooth transitions.
 */
export class UiProgress extends UiElement {
  /**
   * Creates an instance of UiProgress.
   * @returns {UiProgress} A new UiProgress instance.
   */
  static override instanciate(): UiProgress {
    return new UiProgress();
  }

  protected override _className = 'UiProgress';

  value = 0.6;
  /** The value of a full bar. */
  max = 1;
  /** The side it grows from. */
  from: 'left' | 'right' | 'top' | 'bottom' = 'left';
  trackColor = new Color(0, 0, 0, 0.5);
  fillColor = new Color(0.3, 0.75, 0.45);
  radius = 6;
  /** Space between the bar and the edge. */
  inset = 2;
  /** Seconds it takes to reach a new value (0: at once). */
  smooth = 0.15;

  private _shown = -1;

  /**
   * Gets the fields that should be saved when serializing the element.
   * @returns {readonly string[]} An array of field names to save.
   */
  override get savedFields(): readonly string[] {
    return ['value', 'max', 'from', 'trackColor', 'fillColor', 'radius', 'inset', 'smooth', 'blocksPointer'];
  }

  /**
   * Calculates the current progress ratio (0 to 1).
   * @returns {number} The calculated part, clamped between 0 and 1.
   */
  get part(): number {
    return this.max > 0 ? Math.min(1, Math.max(0, this.value / this.max)) : 0;
  }

  /**
   * Updates the internal state, handling smooth transitions towards the target value.
   * @param {number} elapsed The time elapsed since the last update in seconds.
   */
  override update(elapsed: number): void {
    if (this._shown < 0 || this.smooth <= 0) this._shown = this.part;
    else this._shown += (this.part - this._shown) * (1 - Math.exp((-3 * elapsed) / this.smooth));
    if (Math.abs(this._shown - this.part) < 1e-3) this._shown = this.part;
  }

  /**
   * Renders the progress bar onto the painter context.
   * @param {UiPainter} painter The painter object used for drawing.
   * @param {UiNode} node The node associated with this element, providing dimensions.
   */
  override paint(painter: UiPainter, node: UiNode): void {
    const running = this.parent.scene?.isRunning && this._shown >= 0;
    const part = running ? this._shown : this.part, { width, height } = node, i = this.inset;
    painter.box({ x: 0, y: 0, width, height, color: this.trackColor.toVec4(), radius: this.radius });
    const w = Math.max(0, width - i * 2), h = Math.max(0, height - i * 2), across = this.from === 'left' || this.from === 'right';
    const fw = across ? w * part : w, fh = across ? h : h * part;
    painter.box({
      x: this.from === 'right' ? i + w - fw : i, y: this.from === 'bottom' ? i + h - fh : i, width: fw, height: fh,
      color: this.fillColor.toVec4(), radius: Math.max(0, this.radius - i),
    });
  }
}