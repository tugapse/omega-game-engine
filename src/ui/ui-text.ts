// Text of the interface, in the rectangle of its element.
import { Color } from '../core/color';
import { TextBlock } from '../text/text-block';
import type { TextAlign, TextOverflow, TextVerticalAlign } from '../text/text-layout';
import { TEXT_STYLE_FIELDS, TextStyle } from '../text/text-style';
import { UiElement } from './ui-element';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';
import type { UiPoint } from './ui-rect';

export class UiText extends UiElement implements TextStyle {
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

  override get savedFields(): readonly string[] {
    return [...TEXT_STYLE_FIELDS, 'verticalAlign', 'wrap', 'overflow', 'minSize', 'blocksPointer'];
  }

  override fitSize(width: number | undefined): UiPoint | null {
    const layout = this._measured.layout(this, { width, wrap: this.wrap && width !== undefined });
    return layout && { x: Math.ceil(layout.width), y: Math.ceil(layout.height) };
  }

  override paint(painter: UiPainter, node: UiNode): void {
    const layout = this._block.layout(this, {
      width: node.width, height: node.height, wrap: this.wrap, overflow: this.overflow,
      verticalAlign: this.verticalAlign, minSize: this.minSize,
    });
    if (layout) painter.text(this._block, this, layout);
    else painter.complete = false;
  }
}
