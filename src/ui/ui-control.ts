// The base of what answers to the player: the pointer, the keyboard, a gamepad.
import { Color } from '../core/color';
import { UiElement } from './ui-element';
import type { UiNode } from './ui-node';
import type { UiPainter, UiShade } from './ui-painter';

/**
 * @type {('left' | 'right' | 'up' | 'down')}
 * Defines the possible directions for directional input controls.
 */
export type UiDirectionKey = 'left' | 'right' | 'up' | 'down';

/**
 * Abstract base class for any UI control element that responds to player input
 * (pointer, keyboard, or gamepad).
 * @extends UiElement
 */
export abstract class UiControl extends UiElement {
  /**
   * @property {boolean} blocksPointer
   * Indicates whether this control intercepts pointer events.
   */
  override blocksPointer = true;

  /**
   * @property {boolean} interactable
   * If false, the control is visible but unresponsive to input.
   */
  interactable = true;
  /**
   * @property {Color} hoverShade
   * The shade applied when the mouse hovers over the control.
   */
  hoverShade = new Color(1, 1, 1, 0.14);
  /**
   * @property {Color} pressedShade
   * The shade applied when the control is actively pressed.
   */
  pressedShade = new Color(0, 0, 0, 0.22);
  /**
   * @property {number} disabledOpacity
   * The opacity applied when the control is disabled.
   */
  disabledOpacity = 0.45;

  /**
   * @property {boolean} hovered
   * Tracks whether the pointer is currently over this control.
   */
  hovered = false;
  /**
   * @property {boolean} pressed
   * Tracks whether the control is currently being pressed.
   */
  pressed = false;
  /**
   * @property {boolean} focused
   * Tracks whether the control currently has input focus (keyboard/gamepad).
   */
  focused = false;

  /**
   * @readonly
   * @protected
   * @static
   * @type {readonly string[]}
   * Defines the fields that every control instance must save state for.
   */
  protected static readonly CONTROL_FIELDS: readonly string[] = ['interactable', 'hoverShade', 'pressedShade', 'disabledOpacity', 'blocksPointer'];

  /**
   * @returns {boolean} True if the control drags itself independently of its parent container.
   */
  get drags(): boolean {
    return false;
  }

  /**
   * @returns {UiShade | null} The visual shade applied to the element based on its state (pressed or hovered).
   */
  get shade(): UiShade {
    if (!this.interactable) return null;
    if (this.pressed) return this.pressedShade.toVec4();
    return this.hovered ? this.hoverShade.toVec4() : null;
  }

  /**
   * Handles the event when the pointer is pressed down on this control at a specific coordinate within its local space.
   * @param {UiNode} node The UI node containing this control.
   * @param {number} x The x-coordinate of the pointer down event in local space.
   * @param {number} y The y-coordinate of the pointer down event in local space.
   * @returns {void}
   */
  pointerDown(_node: UiNode, _x: number, _y: number): void {}
  /**
   * Handles the event when the pointer held by this control moves.
   * @param {UiNode} node The UI node containing this control.
   * @param {number} x The new x-coordinate of the pointer in local space.
   * @param {number} y The new y-coordinate of the pointer in local space.
   * @returns {void}
   */
  pointerMove(_node: UiNode, _x: number, _y: number): void {}
  /**
   * Handles the event when the pointer held by this control is released.
   * @param {UiNode} node The UI node containing this control.
   * @param {boolean} inside True if the pointer was released over this control.
   * @returns {void}
   */
  pointerUp(_node: UiNode, _inside: boolean): void {}
  /**
   * Handles the submission event, typically triggered by 'Enter' or a gamepad button press.
   * @returns {void}
   */
  submit(): void {}
  /**
   * Handles directional input (e.g., arrow keys) while the control has focus.
   * @param {UiDirectionKey} key The direction key pressed.
   * @returns {boolean} True if the control consumed the input and should retain focus (e.g., a slider).
   */
  arrow(_key: UiDirectionKey): boolean {
    return false;
  }

  /**
   * Calls a specified method on all behaviours attached to the same entity, provided they possess that method.
   * @param {string} method The name of the method to call on the behaviours.
   * @param {unknown} [value] An optional value to pass to the called method.
   * @returns {void}
   */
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

  /**
   * Renders the control element using the provided painter and node context.
   * @param {UiPainter} painter The painter object used for drawing.
   * @param {UiNode} node The UI node context.
   * @returns {void}
   */
  override paint(_painter: UiPainter, _node: UiNode): void {}
}