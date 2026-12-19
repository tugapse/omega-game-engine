// Something that is on or off: a tick box or a switch, at the left of its
// element (a text in the rest of it is its label). Toggles with the same group
// are choices: turning one on turns the others off.
import { Color } from '../core/color';
import { UiControl } from './ui-control';
import { UiEvent } from './ui-event';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';

export class UiToggle extends UiControl {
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

  override get savedFields(): readonly string[] {
    return [...UiControl.CONTROL_FIELDS, 'on', 'look', 'group', 'offColor', 'onColor', 'markColor', 'radius'];
  }

  /** Turns it on or off, and tells who listens if it changed. */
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

  override pointerUp(_node: UiNode, inside: boolean): void {
    if (inside) this.submit();
  }

  override submit(): void {
    // A choice is left by taking another one.
    this.set(this.group ? true : !this.on);
  }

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
