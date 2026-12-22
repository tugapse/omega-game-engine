// A value the player drags between two ends.
import { Color } from '../core/color';
import { UiControl, UiDirectionKey } from './ui-control';
import { UiEvent } from './ui-event';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';

/**
 * Represents a slider UI control that allows users to select a value
 * within a defined range by dragging a knob or using arrow keys.
 * It manages the value, range limits, and visual representation of the slider.
 */
export class UiSlider extends UiControl {
  /**
   * Creates a new instance of UiSlider.
   * @returns {UiSlider} A new UiSlider instance.
   */
  static override instanciate(): UiSlider {
    return new UiSlider();
  }

  protected override _className = 'UiSlider';

  value = 0.5;
  min = 0;
  max = 1;
  /** It moves in steps of this size (0: any value). */
  step = 0;
  trackColor = new Color(0.2, 0.23, 0.29);
  fillColor = new Color(0.25, 0.55, 0.95);
  knobColor = new Color(1, 1, 1);
  /** Thickness of the track. */
  thickness = 6;

  readonly onChange = new UiEvent<number>();

  /**
   * Gets the list of fields that should be saved when the control state is persisted.
   * @returns {readonly string[]} An array of field names to save.
   */
  override get savedFields(): readonly string[] {
    return [...UiControl.CONTROL_FIELDS, 'value', 'min', 'max', 'step', 'trackColor', 'fillColor', 'knobColor', 'thickness'];
  }

  /**
   * Determines if the slider supports dragging interaction.
   * @returns {boolean} True if dragging is supported.
   */
  override get drags(): boolean {
    return true;
  }

  /**
   * Calculates the normalized position of the slider value (0 to 1).
   * @returns {number} The normalized position.
   */
  get part(): number {
    return this.max === this.min ? 0 : Math.min(1, Math.max(0, (this.value - this.min) / (this.max - this.min)));
  }

  /**
   * Sets the value of the slider, ensuring it respects min, max, and step constraints,
   * and notifies listeners if the value changes.
   * @param {number} value The desired new value.
   */
  set(value: number): void {
    const low = Math.min(this.min, this.max), high = Math.max(this.min, this.max);
    let v = this.step > 0 ? this.min + Math.round((value - this.min) / this.step) * this.step : value;
    v = Math.min(high, Math.max(low, +v.toFixed(6)));
    if (v === this.value) return;
    this.value = v;
    this.onChange.emit(v);
    this.tell('onUiChange', v);
  }

  /**
   * Handles the pointer down event, initiating a drag operation.
   * @param {UiNode} node The UI node associated with the event.
   * @param {number} x The x-coordinate of the event.
   */
  override pointerDown(node: UiNode, x: number): void {
    this.drag(node, x);
  }

  /**
   * Handles the pointer move event, continuing the drag operation if active.
   * @param {UiNode} node The UI node associated with the event.
   * @param {number} x The x-coordinate of the event.
   */
  override pointerMove(node: UiNode, x: number): void {
    this.drag(node, x);
  }

  /**
   * Handles arrow key input, adjusting the slider value based on the key pressed.
   * @param {UiDirectionKey} key The direction key pressed ('left' or 'right').
   * @returns {boolean} True if the key was consumed by this control.
   */
  override arrow(key: UiDirectionKey): boolean {
    if (key !== 'left' && key !== 'right') return false;
    this.set(this.value + (this.step > 0 ? this.step : (this.max - this.min) / 20) * (key === 'right' ? 1 : -1));
    return true;
  }

  /**
   * Renders the slider control onto the painter canvas.
   * @param {UiPainter} painter The painter instance used for drawing.
   * @param {UiNode} node The UI node defining the drawing area.
   */
  override paint(painter: UiPainter, node: UiNode): void {
    const knob = Math.min(node.height, node.width), room = node.width - knob, x = room * this.part, t = Math.min(this.thickness, node.height);
    const y = (node.height - t) / 2, line = { y, height: t, radius: t / 2 };
    painter.box({ ...line, x: knob / 2, width: room, color: this.trackColor.toVec4() });
    painter.box({ ...line, x: knob / 2, width: x, color: this.fillColor.toVec4() });
    painter.box({ x, y: (node.height - knob) / 2, width: knob, height: knob, color: this.knobColor.toVec4(), radius: knob / 2 });
  }

  /**
   * Calculates and sets the slider value based on the provided x-coordinate during a drag operation.
   * @param {UiNode} node The UI node defining the control area.
   * @param {number} x The current x-coordinate of the pointer.
   */
  private drag(node: UiNode, x: number): void {
    const knob = Math.min(node.height, node.width), room = node.width - knob;
    if (room > 0) this.set(this.min + (this.max - this.min) * Math.min(1, Math.max(0, (x - knob / 2) / room)));
  }
}