// Text of the interface, in the rectangle of its element.
import { Color } from '../core/color';
import { TextBlock } from '../text/text-block';
import type { TextAlign, TextOverflow, TextVerticalAlign } from '../text/text-layout';
import { TEXT_STYLE_FIELDS, TextStyle } from '../text/text-style';
import { UiElement } from './ui-element';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';
import type { UiPoint } from './ui-rect';

/**
 * Represents a text element within the UI, handling text rendering, layout,
 * and styling properties.
 * @implements {TextStyle}
 */
export class UiText extends UiElement implements TextStyle {
  /**
   * Creates a new instance of UiText.
   * @returns {UiText} A new UiText instance.
   */
  static override instanciate(): UiText {
    return new UiText();
  }

  protected override _className = 'UiText';

  text = 'Text';
  font = '';
  weight = 400;
  italic = false;
  size = 24;
  color = new Color(1, 1, 1);
  align: TextAlign = 'left';
  verticalAlign: TextVerticalAlign = 'middle';
  letterSpacing = 0;
  lineSpacing = 1;
  /** Goes on in the next line at the rectangle's edge. */
  wrap = true;
  overflow: TextOverflow = 'visible';
  /** Shrinks the text down to this size until it fits its rectangle (0: never). */
  minSize = 0;
  outline = 0;
  outlineColor = new Color(0, 0, 0);
  shadow = false;
  shadowColor = new Color(0, 0, 0, 0.6);
  shadowOffset = { x: 1, y: 2 };
  shadowBlur = 2;

  private readonly _block = new TextBlock();
  private readonly _measured = new TextBlock();

  /**
   * Gets the list of fields that are saved when the element is serialized.
   * @returns {readonly string[]} An array of field names to save.
   */
  override get savedFields(): readonly string[] {
    return [...TEXT_STYLE_FIELDS, 'verticalAlign', 'wrap', 'overflow', 'minSize', 'blocksPointer'];
  }

  /**
   * Calculates the required size for the text element based on the available width.
   * @param {number | undefined} width The available width for the element.
   * @returns {UiPoint | null} The calculated size (width and height) or null if layout fails.
   */
  override fitSize(width: number | undefined): UiPoint | null {
    const layout = this._measured.layout(this, { width, wrap: this.wrap && width !== undefined });
    return layout && { x: Math.ceil(layout.width), y: Math.ceil(layout.height) };
  }

  /**
   * Renders the text element onto the painter context.
   * @param {UiPainter} painter The painter object used for drawing.
   * @param {UiNode} node The node context for rendering.
   */
  override paint(painter: UiPainter, node: UiNode): void {
    const layout = this._block.layout(this, {
      width: node.width, height: node.height, wrap: this.wrap, overflow: this.overflow,
      verticalAlign: this.verticalAlign, minSize: this.minSize,
    });
    if (layout) painter.text(this._block, this, layout);
    else painter.complete = false;
  }
}