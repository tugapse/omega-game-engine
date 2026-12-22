/**
 * Represents a visual panel element in the UI.
 * This element can be styled with a solid color or a gradient,
 * featuring rounded corners and an optional border.
 */
// A box: a colour or a gradient, round corners, a border.
import { Color } from '../core/color';
import { QuadGradient } from '../core/quads/quad-batch';
import { UiElement } from './ui-element';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';

/**
 * Represents a UI Panel element.
 * Extends UiElement to provide visual styling capabilities like color, gradient, and borders.
 */
export class UiPanel extends UiElement {
  /**
   * Creates a new instance of UiPanel.
   * @returns {UiPanel} A new UiPanel instance.
   */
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

  /**
   * Gets the list of fields that should be saved when serializing the panel.
   * @returns {readonly string[]} An array of field names to save.
   */
  override get savedFields(): readonly string[] {
    return ['color', 'gradient', 'endColor', 'radius', 'border', 'borderColor', 'blocksPointer'];
  }

  /**
   * Renders the UI panel onto the painter.
   * @param {UiPainter} painter The painter instance used for drawing.
   * @param {UiNode} node The node context providing dimensions (width/height).
   */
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