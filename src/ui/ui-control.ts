// The base of what answers to the player: the pointer, the keyboard, a gamepad.
import { Color } from '../core/color';
import { UiElement } from './ui-element';
import type { UiNode } from './ui-node';
import type { UiPainter, UiShade } from './ui-painter';

export type UiDirectionKey = 'left' | 'right' | 'up' | 'down';

export abstract class UiControl extends UiElement {
  override blocksPointer = true;

  /** Off: it is seen, dimmed, but does not answer. */
  interactable = true;
  /** Put over it while the mouse is on it (the alpha is how much). */
  hoverShade = new Color(1, 1, 1, 0.14);
  /** Put over it while it is pressed. */
  pressedShade = new Color(0, 0, 0, 0.22);
  /** Its opacity while it is off. */
  disabledOpacity = 0.45;

  hovered = false;
  pressed = false;
  /** The keyboard or the gamepad are on it. */
  focused = false;

  /** The fields every control saves. */
  protected static readonly CONTROL_FIELDS: readonly string[] = ['interactable', 'hoverShade', 'pressedShade', 'disabledOpacity', 'blocksPointer'];

  /** It drags by itself: a list it is in does not slide with it. */
  get drags(): boolean {
    return false;
  }

  /** What its state puts over the element. */
  get shade(): UiShade {
    if (!this.interactable) return null;
    if (this.pressed) return this.pressedShade.toVec4();
    return this.hovered ? this.hoverShade.toVec4() : null;
  }

  /** The pointer went down on it, at a point of its own space. */
  pointerDown(_node: UiNode, _x: number, _y: number): void {}
  /** The pointer it holds moved. */
  pointerMove(_node: UiNode, _x: number, _y: number): void {}
  /** The pointer it holds went up; `inside`: over it. */
  pointerUp(_node: UiNode, _inside: boolean): void {}
  /** Enter, or the gamepad's button. */
  submit(): void {}
  /** An arrow key while it has the focus. True: it used it (a slider), and the focus stays. */
  arrow(_key: UiDirectionKey): boolean {
    return false;
  }

  /** Calls a method of the scripts on the same entity, if they have it. */
  protected tell(method: string, value?: unknown): void {
    for (const b of this.parent?.behaviours ?? []) {
      if (b === this || typeof b[method] !== 'function') continue;
      try {
        b[method](value);
      } catch (error) {
        console.error(`[ui] ${b.className}.${method} failed`, error);
      }
    }
  }

  override paint(_painter: UiPainter, _node: UiNode): void {}
}
