// A field to write in. The writing itself is done by a hidden <input> of the
// page, so a phone shows its keyboard, and accents, pasting and selecting work
// as in any other field; what is drawn is the engine's own text.
import { Color } from '../core/color';
import { TextBlock } from '../text/text-block';
import { TextLayout } from '../text/text-layout';
import type { TextStyle } from '../text/text-style';
import { UiControl } from './ui-control';
import { UiEvent } from './ui-event';
import { UiInteraction } from './ui-interaction';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';

const CLEAR = new Color(0, 0, 0, 0), NO_OFFSET = { x: 0, y: 0 };

/**
 * Represents a user input field within the UI.
 * It manages the display of text, handles input events by leveraging a hidden HTML input element,
 * and emits events when the value changes or the user submits the input.
 */
export class UiInput extends UiControl {
  /**
   * Creates a new instance of UiInput.
   * @returns {UiInput} A new UiInput instance.
   */
  static override instanciate(): UiInput {
    return new UiInput();
  }

  protected override _className = 'UiInput';

  value = '';
  /** Shown while it is empty. */
  placeholder = '';
  font = '';
  size = 22;
  color = new Color(1, 1, 1);
  placeholderColor = new Color(1, 1, 1, 0.4);
  selectionColor = new Color(0.25, 0.55, 0.95, 0.5);
  /** Space at its left and right. */
  padding = 12;
  /** Characters at most (0: any number). */
  maxLength = 0;
  /** Shows dots instead of what is written. */
  password = false;

  /** What is written changed. */
  readonly onChange = new UiEvent<string>();
  /** Enter was pressed. */
  readonly onSubmit = new UiEvent<string>();

  private readonly _block = new TextBlock();
  private _field: HTMLInputElement | null = null;
  private _slide = 0;

  /**
   * Gets the list of fields that can be saved for this control.
   * @returns {readonly string[]} An array of field names.
   */
  override get savedFields(): readonly string[] {
    return [...UiControl.CONTROL_FIELDS, 'value', 'placeholder', 'font', 'size', 'color', 'placeholderColor', 'selectionColor', 'padding', 'maxLength', 'password'];
  }

  /**
   * Checks if the input is currently being edited (i.e., the hidden HTML input is active).
   * @returns {boolean} True if the input is being edited, false otherwise.
   */
  get editing(): boolean {
    return !!this._field;
  }

  /**
   * Handles the pointer up event. If the interaction occurred inside the control, it triggers submission.
   * @param {UiNode} _node The node associated with the event.
   * @param {boolean} inside Whether the event occurred inside the control bounds.
   */
  override pointerUp(_node: UiNode, inside: boolean): void {
    if (inside) this.submit();
  }

  /**
   * Starts the input process by creating and focusing a hidden HTML input element.
   * This allows native browser input handling (keyboard, pasting, etc.) while the UI draws the text.
   */
  override submit(): void {
    if (this._field || typeof document === 'undefined') return;
    UiInteraction.editing?.end();
    const field = document.createElement('input');
    field.type = this.password ? 'password' : 'text';
    field.autocomplete = 'off';
    field.value = this.value;
    if (this.maxLength > 0) field.maxLength = this.maxLength;
    // 16 px: smaller, and a phone zooms into the page.
    field.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px;pointer-events:none';
    field.addEventListener('input', () => {
      this.value = field.value;
      this.onChange.emit(this.value);
      this.tell('onUiChange', this.value);
    });
    field.addEventListener('keydown', (event) => {
      // The game does not hear what is being written.
      event.stopPropagation();
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      this.end();
      (this.canvas as HTMLElement | null)?.focus?.();
      if (event.key === 'Enter') this.onSubmit.emit(this.value);
    });
    field.addEventListener('blur', () => this.end());
    document.body.appendChild(field);
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
    this._field = field;
    UiInteraction.editing = this;
  }

  /**
   * Stops the input process, removes the hidden HTML input element, and resets the editing state.
   */
  end(): void {
    const field = this._field;
    if (!field) return;
    this._field = null;
    if (UiInteraction.editing === (this as unknown)) UiInteraction.editing = null;
    field.remove();
  }

  /**
   * Cleans up resources when the control is destroyed, ensuring the hidden input is removed.
   */
  override destroy(): void {
    this.end();
    super.destroy();
  }

  /**
   * Renders the UIInput control onto the painter.
   * It draws the text content, handles selection highlighting, and manages text scrolling if necessary.
   * @param {UiPainter} painter The painter instance used for drawing.
   * @param {UiNode} node The node defining the bounds for drawing.
   */
  override paint(painter: UiPainter, node: UiNode): void {
    const empty = !this.value, shown = empty ? this.placeholder : this.password ? '•'.repeat(this.value.length) : this.value;
    const style = this.style(shown, empty ? this.placeholderColor : this.color);
    const layout = this._block.layout(style, { height: node.height, verticalAlign: 'middle' });
    if (!layout) {
      painter.complete = false;
      return;
    }
    const room = node.width - this.padding * 2, field = this._field;
    const x = (index: number) => (empty ? 0 : layout.caret(UiInput.characterAt(shown, index)).x);
    const from = x(field?.selectionStart ?? 0), to = x(field?.selectionEnd ?? 0);
    const caret = field?.selectionDirection === 'backward' ? from : to;
    // A text longer than the field slides so that the pen is seen.
    if (!field) this._slide = 0;
    else if (caret - this._slide > room) this._slide = caret - room;
    else if (caret < this._slide) this._slide = caret;
    painter.use({ ...node, clip: painter.within(node, this.padding - 2) });
    const left = this.padding - this._slide, line = { y: layout.top, height: layout.height };
    if (field && from !== to) painter.box({ ...line, x: left + from, width: to - from, color: this.selectionColor.toVec4() });
    painter.text(this._block, style, layout, left);
    if (field && (performance.now() / 500) % 2 < 1.2) {
      painter.box({ ...line, x: left + caret, width: Math.max(1.5, 1 / (painter.pixels || 1)), color: this.color.toVec4() });
    }
  }

  /**
   * Retrieves the canvas element associated with the UI interaction system.
   * @returns {unknown} The canvas element, or undefined if not available.
   */
  private get canvas(): unknown {
    return UiInteraction.canvases[0]?._gl?.canvas;
  }

  /**
   * Calculates the character index in the UTF-16 string based on the character count.
   * @param {string} text The text string.
   * @param {number} index The character count (UTF-16 units).
   * @returns {number} The corresponding character index in the string.
   */
  private static characterAt(text: string, index: number): number {
    return TextLayout.characters(text.slice(0, index)).length;
  }

  /**
   * Generates the TextStyle object used for rendering the text.
   * @param {string} text The text content to style.
   * @param {Color} color The color to apply to the text.
   * @returns {TextStyle} The configured text style.
   */
  private style(text: string, color: Color): TextStyle {
    return {
      text, color, font: this.font, size: this.size, weight: 400, italic: false, align: 'left', letterSpacing: 0, lineSpacing: 1,
      outline: 0, outlineColor: CLEAR, shadow: false, shadowColor: CLEAR, shadowOffset: NO_OFFSET, shadowBlur: 0,
    };
  }
}