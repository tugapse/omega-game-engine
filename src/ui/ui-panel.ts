// A box: a colour or a gradient, round corners, a border.
import { Color } from '../core/color';
import { QuadGradient } from '../core/quads/quad-batch';
import { UiElement } from './ui-element';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';

export class UiPanel extends UiElement {
  static override instanciate(): UiPanel {
    return new UiPanel();
  }

  protected override _className = 'UiPanel';
  override blocksPointer = true;

  color = new Color(0.1, 0.12, 0.16, 0.85);
  gradient: 'none' | 'vertical' | 'horizontal' = 'none';
  /** The colour the gradient ends in. */
  endColor = new Color(0.05, 0.06, 0.08, 0.85);
  radius = 8;
  /** Width of the border, inside the box (0: none). */
  border = 0;
  borderColor = new Color(1, 1, 1, 0.25);

  override get savedFields(): readonly string[] {
    return ['color', 'gradient', 'endColor', 'radius', 'border', 'borderColor', 'blocksPointer'];
  }

  override paint(painter: UiPainter, node: UiNode): void {
    painter.box({
      x: 0, y: 0, width: node.width, height: node.height,
      color: this.color.toVec4(), radius: this.radius, border: this.border, borderColor: this.borderColor.toVec4(),
      ...(this.gradient === 'none' ? {} : {
        color2: this.endColor.toVec4(), gradient: this.gradient === 'vertical' ? QuadGradient.Vertical : QuadGradient.Horizontal,
      }),
    });
  }
}
