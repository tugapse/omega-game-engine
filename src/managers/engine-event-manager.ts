import { Mouse, Keybord, GamepadManager, Pointer } from "../core";
import { Engine } from "../engine";

/**
 * @class EngineEventManager
 * @description Manages all input events (mouse, keyboard, pointer, gamepad) for the game engine,
 * binding them to the canvas and global document listeners.
 */
export class EngineEventManager {
  private engine: Engine;
  private canvas: HTMLCanvasElement;

  /**
   * @param engine The main game engine instance.
   * @param canvas The HTMLCanvasElement where input events are primarily captured.
   */
  constructor(engine: Engine, canvas: HTMLCanvasElement) {
    this.engine = engine;
    this.canvas = canvas;
  }

  /**
   * Initializes all necessary event listeners on the canvas and the global document/window.
   * This method sets up the input handling infrastructure.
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
    // Touch, pen and mouse as pointers (Pointer); no browser scrolling or zooming on the canvas.
    this.canvas.style.touchAction = 'none';
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);

    // Global event listeners
    document.addEventListener(
      'visibilitychange',
      this.onEngineVisibilityChange,
    );
    window.addEventListener('focus', this.onEngineWindowFocus);
    window.addEventListener('blur', this.onEngineWindowBlur);
  }

  /**
   * Removes all event listeners bound to the canvas, document, and window.
   */
  public destroy(): void {
    this.canvas.removeEventListener('contextmenu', this.onEngineContextMenu);
    this.canvas.removeEventListener('keydown', this.onEngineKeyDown);
    this.canvas.removeEventListener('keyup', this.onEngineKeyUp);
    this.canvas.removeEventListener('mousemove', this.onEngineMouseMove);
    this.canvas.removeEventListener('mousedown', this.onEngineMouseDown);
    this.canvas.removeEventListener('mouseup', this.onEngineMouseUp);
    this.canvas.removeEventListener('mouseleave', this.onEngineMouseLeave);
    this.canvas.removeEventListener('focus', this.onEngineFocus);
    this.canvas.removeEventListener('blur', this.onEngineBlur);
    this.canvas.removeEventListener('wheel', this.onEngineMouseScroll);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);

    document.removeEventListener('visibilitychange', this.onEngineVisibilityChange);
    window.removeEventListener('focus', this.onEngineWindowFocus);
    window.removeEventListener('blur', this.onEngineWindowBlur);
  }

  private onPointerLeave = (): void => {
    Pointer.router?.hover(null);
  };

  /**
   * Calculates the coordinates of an event relative to the canvas boundaries.
   * @param event The PointerEvent containing client coordinates.
   * @returns A tuple containing [x, y] coordinates relative to the canvas.
   */
  private pointerXY(event: PointerEvent): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  }

  /**
   * Handles pointer down events. Captures the pointer and registers the start of interaction.
   * @param event The PointerEvent that occurred on pointer down.
   */
  private onPointerDown = (event: PointerEvent): void => {
    this.canvas.setPointerCapture?.(event.pointerId);
    Pointer._down(event.pointerId, event.pointerType, ...this.pointerXY(event), event.timeStamp);
  };

  /**
   * Handles pointer move events. Updates pointer position if the pointer is active.
   * @param event The PointerEvent that occurred during movement.
   */
  private onPointerMove = (event: PointerEvent): void => {
    if (!Pointer.active.has(event.pointerId)) {
      if (event.pointerType === 'mouse' && Pointer.router) {
        const [x, y] = this.pointerXY(event);
        Pointer.router.hover({ x, y });
      }
      return;
    }
    // Coalesced events keep the full path of fast swipes.
    const events = event.getCoalescedEvents?.() ?? [];
    for (const e of events.length ? events : [event]) Pointer._move(event.pointerId, ...this.pointerXY(e), e.timeStamp);
  };

  /**
   * Handles pointer up events. Registers the end of pointer interaction.
   * @param event The PointerEvent that occurred on pointer up.
   */
  private onPointerUp = (event: PointerEvent): void => {
    Pointer._up(event.pointerId, ...this.pointerXY(event), event.timeStamp, event.type === 'pointercancel');
  };

  /**
   * Updates the state of input managers (Mouse, Keyboard, Gamepad) for the current frame.
   * Resets transient input states like movement and wheel deltas.
   */
  public update(): void {
    Mouse.mouseMovement.x = 0;
    Mouse.mouseMovement.y = 0;
    Mouse.wheelX = 0;
    Mouse.wheelY = 0;
    Keybord.keyUp = {};
    Keybord.keyPress = {};

    GamepadManager.update();
  }

  /**
   * Prevents the default context menu from appearing when right-clicking on the canvas.
   * @param event The MouseEvent for the context menu.
   */
  private onEngineContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  /**
   * Registers a key press event by setting the corresponding key in the keyDown map.
   * @param event The KeyboardEvent for the key down action.
   */
  private onEngineKeyDown = (event: KeyboardEvent): void => {
    if (Keybord.router?.(event)) {
      // The page would scroll, or Tab would leave the game.
      event.preventDefault();
      return;
    }
    const key = event.key.toLowerCase();
    // Held keys repeat keydown: only the first one is a press.
    if (!Keybord.keyDown[key]) Keybord.keyPress[key] = true;
    Keybord.keyDown[key] = true;
  };

  /**
   * Registers a key release event: keyUp for this frame, if the key was down.
   * @param event The KeyboardEvent for the key up action.
   */
  private onEngineKeyUp = (event: KeyboardEvent): void => {
    if (Keybord.keyDown[event.key.toLowerCase()]) {
      Keybord.keyUp[event.key.toLowerCase()] = true;
    }
    Keybord.keyDown[event.key.toLowerCase()] = false;
  };

  /**
   * Updates mouse position and movement deltas based on mouse movement over the canvas.
   * @param event The MouseEvent containing movement data.
   */
  private onEngineMouseMove = (event: MouseEvent): void => {
    const canvasRect = this.canvas.getBoundingClientRect();
    Mouse.mousePosition.x = Math.max(event.clientX - canvasRect.x, 0);
    Mouse.mousePosition.y = Math.max(event.clientY - canvasRect.y, 0);
    Mouse.mouseMovement.x = event.movementX;
    Mouse.mouseMovement.y = event.movementY;
  };

  /**
   * Registers a mouse button press event.
   * @param event The MouseEvent for the button down action.
   */
  private onEngineMouseDown = (event: MouseEvent): void => {
    if (this.engine.isFocused) {
      event.preventDefault();
    }
    // The interface has this press: scripts that only ask for the buttons do not see it.
    if (Pointer.overUi) return;
    Mouse.mouseButtonDown[event.button] = true;
  };

  /**
   * Registers a mouse button release event.
   * @param event The MouseEvent for the button up action.
   */
  private onEngineMouseUp = (event: MouseEvent): void => {
    Mouse.mouseButtonDown[event.button] = false;
  };

  /**
   * Clears all currently pressed mouse buttons when the mouse leaves the canvas area.
   */
  private onEngineMouseLeave = (): void => {
    for (const buttonIndex in Mouse.mouseButtonDown) {
      if (Mouse.mouseButtonDown[buttonIndex]) {
        Mouse.mouseButtonDown[buttonIndex] = false;
      }
    }
  };

  /**
   * Sets the engine's focused state to true when the canvas gains focus.
   */
  private onEngineFocus = (): void => {
    this.engine.isFocused = true;
  };

  /**
   * Sets the engine's focused state to false when the canvas loses focus.
   */
  private onEngineBlur = (): void => {
    this.engine.isFocused = false;
  };

  /**
   * Captures scroll wheel movement data from the canvas event.
   * @param event The WheelEvent containing delta values.
   */
  private onEngineMouseScroll = (event: WheelEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (Pointer.router?.wheel(event.clientX - rect.left, event.clientY - rect.top, event.deltaX, event.deltaY)) return;
    if (!this.engine.isFocused) return;
    Mouse.wheelY = event.deltaY;
    Mouse.wheelX = event.deltaX;
  };

  /**
   * Updates the engine's tab active state based on the document's visibility.
   */
  private onEngineVisibilityChange = (): void => {
    this.engine.isTabActive = !document.hidden;
  };

  /**
   * Sets the engine's window focused state to true when the browser window gains focus.
   */
  private onEngineWindowFocus = (): void => {
    this.engine.isWindowFocused = true;
  };

  /**
   * Sets the engine's window focused state to false when the browser window loses focus.
   */
  private onEngineWindowBlur = (): void => {
    this.engine.isWindowFocused = false;
  };
}