/**
 * A module for managing input states (mouse, keyboard, gamepad) for an application.
 * It provides static interfaces to query the current state of various input devices.
 */
/**
  A static class for managing mouse input state.
 * It tracks button presses, cursor position, and movement deltas.
 */
export class Mouse {
  /**
    A map that stores the pressed state of each mouse button.
   * `true` if the button is currently held down, `false` otherwise.

   * @type {{ [key: string]: boolean }}
   */
  public static mouseButtonDown: { [key: string]: boolean } = {};
  /**
    The position of the mouse cursor when a button was last pressed.

   * @type {{ x: number, y: number }}
   */
  public static mouseClickPosition: { x: number; y: number } = { x: 0, y: 0 };
  /**
    The current position of the mouse cursor relative to the viewport.

   * @type {{ x: number; y: number }}
   */
  public static mousePosition: { x: number; y: number } = { x: 0, y: 0 };
  /**
    The movement delta of the mouse since the last frame.

   * @type {{ x: number, y: number }}
   */
  public static mouseMovement: { x: number; y: number } = { x: 0, y: 0 };
  /**
    The movement delta of the mouse wheel y since the last frame.

   * @type {number}
   */
  public static wheelX = 0;
  /**
  The movement delta of the mouse wheel x since the last frame.

 * @type {number}
 */
  public static wheelY = 0;

  /**
   * Gets the current mouse position relative to the canvas.
   * @returns An object with x and y coordinates.
   */
  public static getMousePosition(): { x: number; y: number } {
    return { ...this.mousePosition }; // Return a copy to prevent external modification
  }

  /**
   * Gets the mouse movement delta since the last frame.
   * @returns An object with x and y movement deltas.
   */
  public static getMouseMovement(): { x: number; y: number } {
    return { ...this.mouseMovement }; // Return a copy
  }

  /**
   * Checks if a specific mouse button is currently held down.
   * @param button The mouse button to check (0 for left, 1 for middle, 2 for right).
   * @returns True if the button is down, false otherwise.
   */
  public static isMouseButtonDown(button: number): boolean {
    return this.mouseButtonDown[button] === true;
  }

  /**
   * Gets the mouse wheel scroll delta since the last frame.
   * @returns An object with x and y scroll deltas.
   */
  public static getMouseWheelDelta(): { x: number; y: number } {
    return { x: this.wheelX, y: this.wheelY }; // Return a copy
  }
}

/**
  A static class for managing keyboard input state.
 * It tracks the pressed, down, and up states of each key.
 */
export class Keybord {
  /** What sees the keys before the game does: the interface. True: it used the key. */
  public static router: ((event: KeyboardEvent) => boolean) | null = null;
  /**
    A map that stores which keys are currently held down.

   * @type {{ [key: string]: boolean }}
   */
  public static keyDown: { [key: string]: boolean } = {};
  /**
    A map that stores which keys were released in the last frame.

   * @type {{ [key: string]: boolean }}
   */
  public static keyUp: { [key: string]: boolean } = {};
  /**
    A map that stores which keys went down in this frame (not repeated while held).

   * @type {{ [key: string]: boolean }}
   */
  public static keyPress: { [key: string]: boolean } = {};

  /**
   * Checks if a key is currently held down.
   * @param key The key to check (e.g., 'w', 'a', 'shift'). Case-insensitive.
   * @returns True if the key is down, false otherwise.
   */
  public static isKeyDown(key: string): boolean {
    return this.keyDown[key.toLowerCase()] === true;
  }

  /**
   * Checks if a key went down in the current frame (once per press, not while it is held).
   * @param key The key to check. Case-insensitive.
   * @returns True if the key was pressed, false otherwise.
   */
  public static isKeyPressed(key: string): boolean {
    return this.keyPress[key.toLowerCase()] === true;
  }

  /**
   * Checks if a key was released in the current frame.
   * @param key The key to check. Case-insensitive.
   * @returns True if the key was released, false otherwise.
   */
  public static isKeyReleased(key: string): boolean {
    return this.keyUp[key.toLowerCase()] === true;
  }
}

/** Correctly-spelled alias of {@link Keybord}. */
export { Keybord as Keyboard };
/**
 * Manages the state and retrieval of connected gamepads.
 */
export class GamepadManager {
  private static _gamepads: (Gamepad | null)[] = [];

  /**
   * Gets the current array of connected gamepads.
   * @returns An array containing Gamepad objects or nulls.
   */
  public static get gamepads(): (Gamepad | null)[] {
    return this._gamepads;
  }
  /**
   * Updates the internal list of gamepads by querying the browser's gamepad API.
   */
  public static update(): void {
    this._gamepads = Array.from(navigator.getGamepads());
  }
}

/** What the input keeps for one frame. */
export class InputFrame {
  /**
   * Resets input state variables to zero or empty for the start of a new frame.
   * This function must be called once per frame loop.
   */
  static clear() {
    Mouse.mouseMovement.x = 0;
    Mouse.mouseMovement.y = 0;
    Mouse.wheelX = 0;
    Mouse.wheelY = 0;
    Keybord.keyUp = {};
    Keybord.keyPress = {};
  }
}

