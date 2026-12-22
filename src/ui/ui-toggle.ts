/**
 * Represents a UI toggle control, such as a checkbox or a switch.
 * Toggles within the same group are mutually exclusive; activating one deactivates others in the group.
 */
// Something that is on or off: a tick box or a switch, at the left of its
// element (a text in the rest of it is its label). Toggles with the same group
// are choices: turning one on turns the others off.
import { Color } from '../core/color';
import { UiControl } from './ui-control';
import { UiEvent } from './ui-event';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';

/**
 * A UI control element that can be toggled on or off.
 * Supports both 'check' (checkbox-style) and 'switch' rendering modes.
 */
export class UiToggle extends UiControl {
  /**
   * Creates a new instance of UiToggle.
   * @returns {UiToggle} A new UiToggle instance.
   */
  static override instanciate(): UiToggle {
    return new UiToggle();
  }

  protected override _className = 'UiToggle';

  on = false;
  look: 'check' | 'switch' = 'check';
  /** Name of its group of choices; empty: it is on its own. */
  group = '';
  offColor = new Color(0.2, 0.23, 0.29);
  onColor = new Color(0.25, 0.55, 0.95);
  markColor = new Color(1, 1, 1);
  radius = 5;

  readonly onChange = new UiEvent<boolean>();

  /**
   * Gets the fields that should be saved when this control is serialized.
   * @returns {readonly string[]} An array of field names to save.
   */
  override get savedFields(): readonly string[] {
    return [...UiControl.CONTROL_FIELDS, 'on', 'look', 'group', 'offColor', 'onColor', 'markColor', 'radius'];
  }

  /**
   * Turns the toggle on or off, notifying listeners if the state changes.
   * If the toggle belongs to a group and is being turned on, it automatically turns off all other toggles in the same group.
   * @param {boolean} on - The desired state (true for on, false for off).
   */
  set(on: boolean): void {
    if (this.on === on) return;
    if (on && this.group) {
      for (const entity of this.parent?.scene?.objects ?? []) {
        for (const other of entity.getBehaviours(UiToggle)) if (other !== this && other.group === this.group) other.set(false);
      }
    }
    this.on = on;
    this.onChange.emit(on);
    this.tell('onUiChange', on);
  }

  /**
   * Handles pointer up events on the associated UI node.
   * Submits the control if the pointer release occurred inside the node boundaries.
   * @param {UiNode} node - The UI node associated with this control.
   * @param {boolean} inside - Whether the pointer release was inside the node.
   */
  override pointerUp(_node: UiNode, inside: boolean): void {
    if (inside) this.submit();
  }

  /**
   * Submits the control's state change.
   * If the toggle belongs to a group, it sets the state to true (on) if it was previously off,
   * or sets it to false (off) if it was previously on, effectively toggling within the group context.
   */
  override submit(): void {
    // A choice is left by taking another one.
    this.set(this.group ? true : !this.on);
  }

  /**
   * Renders the toggle control onto the painter canvas.
   * The rendering logic differs based on the 'look' property ('check' or 'switch').
   * @param {UiPainter} painter - The painter object used for drawing.
   * @param {UiNode} node - The UI node providing dimensions (width and height).
   */
  override paint(painter: UiPainter, node: UiNode): void {
    const h = node.height, color = (this.on ? this.onColor : this.offColor).toVec4(), mark = this.markColor.toVec4();
    if (this.look === 'switch') {
      const w = Math.min(node.width, h * 1.8), gap = h * 0.12, knob = h - gap * 2;
      painter.box({ x: 0, y: 0, width: w, height: h, color, radius: h / 2 });
      painter.box({ x: this.on ? w - gap - knob : gap, y: gap, width: knob, height: knob, color: mark, radius: knob / 2 });
      return;
    }
    const size = Math.min(node.width, h);
    painter.box({ x: 0, y: 0, width: size, height: size, color, radius: this.radius });
    if (!this.on) return;
    // A tick: two thin boxes that meet at its foot.
    const thick = size * 0.12, line = (x0: number, y0: number, x1: number, y1: number) => {
      const length = Math.hypot(x1 - x0, y1 - y0) * size + thick, angle = (-Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
      painter.box({ x: ((x0 + x1) * size - length) / 2, y: ((y0 + y1) * size - thick) / 2, width: length, height: thick, color: mark, radius: thick / 2 }, angle);
    };
    line(0.26, 0.52, 0.43, 0.69);
    line(0.43, 0.69, 0.75, 0.33);
  }
}