/**
 * @fileoverview Defines the UiButton class, which extends UiControl to provide
 * a clickable UI element. It manages events for clicks, presses, and releases.
 */
// Makes its element a button: the panel or the image beside it is its look.
// Scripts subscribe to `onClick`, or have an `onUiClick()` on the same entity.
import { UiControl } from './ui-control';
import { UiEvent } from './ui-event';
import type { UiNode } from './ui-node';

/**
 * Represents a clickable user interface button.
 * Extends UiControl to handle pointer events and emits specific events upon interaction.
 * @extends UiControl
 */
export class UiButton extends UiControl {
  /**
   * Creates a new instance of UiButton.
   * @returns {UiButton} A new UiButton instance.
   */
  static override instanciate(): UiButton {
    return new UiButton();
  }

  protected override _className = 'UiButton';

  /** Event emitted when the button is clicked (e.g., released while inside). */
  readonly onClick = new UiEvent();
  /** When it goes down and up: for what lasts while it is held (a touch pedal). */
  readonly onPress = new UiEvent();
  /** Event emitted when the button is released. */
  readonly onRelease = new UiEvent();

  /**
   * Returns the fields that should be saved for this control.
   * @returns {readonly string[]} An array of control fields.
   */
  override get savedFields(): readonly string[] {
    return UiControl.CONTROL_FIELDS;
  }

  /**
   * Handles the pointer down event.
   * Emits the onPress event.
   * @override
   */
  override pointerDown(): void {
    this.onPress.emit();
  }

  /**
   * Handles the pointer up event.
   * Emits the onRelease event and submits the click if the pointer was inside the bounds.
   * @param {UiNode} _node The node associated with the event.
   * @param {boolean} inside Whether the pointer was inside the button bounds.
   * @override
   */
  override pointerUp(_node: UiNode, inside: boolean): void {
    this.onRelease.emit();
    if (inside) this.submit();
  }

  /**
   * Submits the button action.
   * Emits the onClick event and calls the 'onUiClick' handler if present.
   * @override
   */
  override submit(): void {
    this.onClick.emit();
    this.tell('onUiClick');
  }
}