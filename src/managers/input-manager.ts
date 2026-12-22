import { Engine } from '../engine';
import { Keybord, Mouse } from '../core';

/**
 * @class InputManager
 * @description Manages all input events (keyboard, mouse, touch, window focus) for the engine.
 * It sets up listeners on the canvas and document to capture user interactions and updates
 * the global state objects (Keybord, Mouse) accordingly.
 */
export class InputManager {
  private engine: Engine;
  private canvas: HTMLCanvasElement;

  /**
   * @param engine The main engine instance to interact with.
   * @param canvas The HTMLCanvasElement on which input events are primarily listened.
   */
  constructor(engine: Engine, canvas: HTMLCanvasElement) {
    this.engine = engine;
    this.canvas = canvas;
  }

  /**
   * @method initialize
   * @description Sets up all necessary event listeners on the canvas and the global document/window
   * to begin capturing user input.
   */
  public initialize(): void {
    this.canvas.tabIndex = 0; // Make canvas focusable
    // Canvas-specific event listeners
    this.canvas.addEventListener('contextmenu', this.onEngineContextMenu);
    this.canvas.addEventListener('keydown', this.onEngineKeyDown);
    this.canvas.addEventListener('keyup', this.onEngineKeyUp);
    this.canvas.addEventListener('mousemove', this.onEngineMouseMove);
    this.canvas.addEventListener('mousedown', this.onEngineMouseDown);
    this.canvas.addEventListener('mouseup', this.onEngineMouseUp);
    this.canvas.addEventListener('mouseleave', this.onEngineMouseLeave);
    this.canvas.addEventListener('focus', this.onEngineFocus);
    this.canvas.addEventListener('blur', this.onEngineBlur);
    this.canvas.addEventListener('wheel', this.onEngineMouseScroll);

    // Global event listeners
    document.addEventListener(
      'visibilitychange',
      this.onEngineVisibilityChange,
    );
    window.addEventListener('focus', this.onEngineWindowFocus);
    window.addEventListener('blur', this.onEngineWindowBlur);
  }

  /**
   * @private
   * @method onEngineContextMenu
   * @param event The MouseEvent triggered by a right-click.
   * @description Prevents the browser's default context menu from appearing.
   * @returns {void}
   */
  private onEngineContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  /**
   * @private
   * @method onEngineKeyDown
   * @param event The KeyboardEvent triggered when a key is pressed.
   * @description Sets Keybord.keyDown, and Keybord.keyPress for this frame on the first keydown of a press.
   * @returns {void}
   */
  private onEngineKeyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    // Held keys repeat keydown: only the first one is a press.
    if (!Keybord.keyDown[key]) Keybord.keyPress[key] = true;
    Keybord.keyDown[key] = true;
  };

  /**
   * @private
   * @method onEngineKeyUp
   * @param event The KeyboardEvent triggered when a key is released.
   * @description Sets Keybord.keyUp for this frame (if the key was down) and resets keyDown.
   * @returns {void}
   */
  private onEngineKeyUp = (event: KeyboardEvent): void => {
    if (Keybord.keyDown[event.key.toLowerCase()]) {
      Keybord.keyUp[event.key.toLowerCase()] = true;
    }
    Keybord.keyDown[event.key.toLowerCase()] = false;
  };

  /**
   * @private
   * @method onEngineMouseMove
   * @param event The MouseEvent triggered by mouse movement over the canvas.
   * @description Updates the mouse position (relative to canvas) and movement delta in the Mouse state.
   * @returns {void}
   */
  private onEngineMouseMove = (event: MouseEvent): void => {
    const canvasRect = this.canvas.getBoundingClientRect();
    Mouse.mousePosition.x = Math.max(event.clientX - canvasRect.x, 0);
    Mouse.mousePosition.y = Math.max(event.clientY - canvasRect.y, 0);
    Mouse.mouseMovement.x = event.movementX;
    Mouse.mouseMovement.y = event.movementY;
  };

  /**
   * @private
   * @method onEngineMouseDown
   * @param event The MouseEvent triggered when a mouse button is pressed down.
   * @description Sets the state for the pressed mouse button, provided the engine is focused.
   * @returns {void}
   */
  private onEngineMouseDown = (event: MouseEvent): void => {
    if (this.engine.isFocused) {
      event.preventDefault();
    }
    Mouse.mouseButtonDown[event.button] = true;
  };

  /**
   * @private
   * @method onEngineMouseUp
   * @param event The MouseEvent triggered when a mouse button is released.
   * @description Sets the state for the released mouse button to false.
   * @returns {void}
   */
  private onEngineMouseUp = (event: MouseEvent): void => {
    Mouse.mouseButtonDown[event.button] = false;
  };

  /**
   * @private
   * @method onEngineMouseLeave
   * @description Resets all mouse button states to false when the mouse leaves the canvas area.
   * @returns {void}
   */
  private onEngineMouseLeave = (): void => {
    for (const buttonIndex in Mouse.mouseButtonDown) {
      if (Mouse.mouseButtonDown[buttonIndex]) {
        Mouse.mouseButtonDown[buttonIndex] = false;
      }
    }
  };

  /**
   * @private
   * @method onEngineFocus
   * @description Sets the engine's focused state to true when the canvas gains focus.
   * @returns {void}
   */
  private onEngineFocus = (): void => {
    this.engine.isFocused = true;
  };

  /**
   * @private
   * @method onEngineBlur
   * @description Sets the engine's focused state to false when the canvas loses focus.
   * @returns {void}
   */
  private onEngineBlur = (): void => {
    this.engine.isFocused = false;
  };

  /**
   * @private
   * @method onEngineMouseScroll
   * @param event The WheelEvent triggered by scrolling the mouse wheel.
   * @description Updates the wheel X and Y values in the Mouse state, but only if the engine is focused.
   * @returns {void}
   */
  private onEngineMouseScroll = (event: WheelEvent): void => {
    if (!this.engine.isFocused) return;
    Mouse.wheelY = event.deltaY;
    Mouse.wheelX = event.deltaX;
  };

  /**
   * @private
   * @method onEngineVisibilityChange
   * @description Updates the engine's tab active state based on the document's visibility.
   * @returns {void}
   */
  private onEngineVisibilityChange = (): void => {
    this.engine.isTabActive = !document.hidden;
  };

  /**
   * @private
   * @method onEngineWindowFocus
   * @description Sets the engine's window focused state to true when the browser window gains focus.
   * @returns {void}
   */
  private onEngineWindowFocus = (): void => {
    this.engine.isWindowFocused = true;
  };

  /**
   * @private
   * @method onEngineWindowBlur
   * @description Sets the engine's window focused state to false when the browser window loses focus.
   * @returns {void}
   */
  private onEngineWindowBlur = (): void => {
    this.engine.isWindowFocused = false;
  };
}