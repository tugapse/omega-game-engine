// Makes its element a button: the panel or the image beside it is its look.
// Scripts subscribe to `onClick`, or have an `onUiClick()` on the same entity.
import { UiControl } from './ui-control';
import { UiEvent } from './ui-event';
import type { UiNode } from './ui-node';

export class UiButton extends UiControl {
  static override instanciate(): UiButton {
    return new UiButton();
  }

  protected override _className = 'UiButton';

  readonly onClick = new UiEvent();
  /** When it goes down and up: for what lasts while it is held (a touch pedal). */
  readonly onPress = new UiEvent();
  readonly onRelease = new UiEvent();

  override get savedFields(): readonly string[] {
    return UiControl.CONTROL_FIELDS;
  }

  override pointerDown(): void {
    this.onPress.emit();
  }

  override pointerUp(_node: UiNode, inside: boolean): void {
    this.onRelease.emit();
    if (inside) this.submit();
  }

  override submit(): void {
    this.onClick.emit();
    this.tell('onUiClick');
  }
}
