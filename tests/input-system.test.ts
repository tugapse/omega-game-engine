import { afterEach, describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when Engine is imported in Node.
vi.hoisted(() => {
  (globalThis as Record<string, unknown>).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import { InputFrame, Keyboard, Keybord, Mouse } from '../src/core/input';
import { Engine } from '../src/engine';
import {
  Input,
  createDefaultInputMap,
  type GamepadLike,
} from '../src/input';

function resetDomInput(): void {
  Keybord.keyDown = {};
  Keybord.keyPress = {};
  Keybord.keyUp = {};
  Mouse.mouseButtonDown = {};
  Mouse.mouseMovement = { x: 0, y: 0 };
  Mouse.wheelX = 0;
  Mouse.wheelY = 0;
}

function makeGamepad(opts: {
  index?: number;
  pressedButtons?: number[];
  axes?: number[];
} = {}): GamepadLike {
  const pressed = new Set(opts.pressedButtons ?? []);
  return {
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD)',
    index: opts.index ?? 0,
    connected: true,
    mapping: 'standard',
    axes: opts.axes ?? [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, (_, i) => ({
      pressed: pressed.has(i),
      value: pressed.has(i) ? 1 : 0,
    })),
  };
}

afterEach(() => {
  Input.reset();
  resetDomInput();
});

describe('Unified static Input system', () => {
  it('exposes Keyboard as an alias of Keybord', () => {
    expect(Keyboard).toBe(Keybord);
  });

  it('triggers the same logical button action from keyboard, mouse, or controller with pressed/down/released transitions', () => {
    let gamepad: GamepadLike | null = null;
    Input.configureControllers({ hid: null, getGamepads: () => [gamepad] });
    Input.defineAction({
      name: 'jump',
      type: 'button',
      bindings: [
        { device: 'keyboard', key: 'space' },
        { device: 'mouse', button: 0 },
        { device: 'controller', button: 'south' },
      ],
    }, 'gameplay');

    // Frame 1: keyboard space down -> pressed + down
    Keybord.keyDown[' '] = true;
    Input.update();
    expect(Input.isActionPressed('jump')).toBe(true);
    expect(Input.isActionDown('jump')).toBe(true);
    expect(Input.isActionReleased('jump')).toBe(false);

    // Frame 2: still held -> down only
    Input.update();
    expect(Input.isActionPressed('jump')).toBe(false);
    expect(Input.isActionDown('jump')).toBe(true);

    // Frame 3: released -> released only
    Keybord.keyDown[' '] = false;
    Input.update();
    expect(Input.isActionDown('jump')).toBe(false);
    expect(Input.isActionReleased('jump')).toBe(true);

    // Frame 4: triggered via controller south button (index 0) -> same logical action!
    gamepad = makeGamepad({ pressedButtons: [0] });
    Input.update();
    expect(Input.isActionPressed('jump')).toBe(true);
    expect(Input.isActionDown('jump')).toBe(true);
  });

  it('evaluates 2D vectors (diagonal-normalized WASD + stick highest-magnitude wins) and 1D axes', () => {
    let gamepad: GamepadLike | null = makeGamepad({ axes: [0, 0, 0, 0] });
    Input.configureControllers({ hid: null, getGamepads: () => [gamepad] });
    Input.loadMap(createDefaultInputMap());
    Input.defineAction({
      name: 'throttle',
      type: 'axis',
      bindings: [
        { device: 'keyboard', negative: 'q', positive: 'e' },
        { device: 'controller', negativeButton: 'triggerL', positiveButton: 'triggerR' },
      ],
    }, 'gameplay');

    // Diagonal W + D -> normalized (+0.707, -0.707) in Y-down
    Keybord.keyDown['w'] = true;
    Keybord.keyDown['d'] = true;
    Input.update();
    const moveKb = Input.getVector2('move');
    expect(moveKb.x).toBeCloseTo(Math.SQRT1_2, 4);
    expect(moveKb.y).toBeCloseTo(-Math.SQRT1_2, 4);

    // Release keyboard, push left stick straight down (Y-down +1)
    Keybord.keyDown['w'] = false;
    Keybord.keyDown['d'] = false;
    gamepad = makeGamepad({ axes: [0, 1, 0, 0], pressedButtons: [7] }); // triggerR = index 7
    Input.update();
    const moveStick = Input.getVector2('move');
    expect(moveStick.x).toBeCloseTo(0, 4);
    expect(moveStick.y).toBeCloseTo(1, 4);
    expect(Input.getAxis('throttle')).toBe(1);
  });

  it('supports multiplayer slots (default keyboardSlot + explicit slot bindings + separate controllers)', () => {
    const gp0 = makeGamepad({ index: 0, pressedButtons: [] });
    const gp1 = makeGamepad({ index: 1, pressedButtons: [0] }); // south on player 2
    Input.configureControllers({ hid: null, getGamepads: () => [gp0, gp1] });
    Input.setKeyboardSlot(0);

    Input.defineAction({
      name: 'swing',
      type: 'button',
      bindings: [
        { device: 'keyboard', key: 'space' },              // slot 0 (keyboardSlot)
        { device: 'keyboard', key: 'enter', slot: 1 },     // explicit slot 1
        { device: 'controller', button: 'south' },         // matches queried slot
      ],
    }, 'gameplay');

    Keybord.keyDown[' '] = true;
    Input.update();

    expect(Input.isActionPressed('swing', 0)).toBe(true);
    expect(Input.isActionPressed('swing', 1)).toBe(true); // from gp1 south

    // Move keyboard default to slot 2
    Input.setKeyboardSlot(2);
    Input.update();
    expect(Input.isActionDown('swing', 0)).toBe(false);
    expect(Input.isActionDown('swing', 2)).toBe(true);
  });

  it('toggles Action Maps (gameplay vs ui) cleanly and resets disabled maps', () => {
    Input.configureControllers({ hid: null, getGamepads: () => [] });
    Input.loadMap(createDefaultInputMap());

    expect(Input.isMapEnabled('gameplay')).toBe(true);
    expect(Input.isMapEnabled('ui')).toBe(false);

    Keybord.keyDown[' '] = true;
    Input.update();
    expect(Input.isActionDown('jump')).toBe(true);
    expect(Input.isActionDown('confirm')).toBe(false);

    // Switch active map to 'ui' -> disables 'gameplay' and resets its states
    Input.setActiveMap('ui');
    expect(Input.isMapEnabled('gameplay')).toBe(false);
    expect(Input.isMapEnabled('ui')).toBe(true);
    expect(Input.isActionDown('jump')).toBe(false);

    Input.update();
    expect(Input.isActionPressed('confirm')).toBe(true);
    expect(Input.isActionDown('ui/confirm')).toBe(true);
  });

  it('round-trips InputMapConfig through JSON including calibration and defaultJoyConMode', () => {
    Input.configureControllers({ hid: null, getGamepads: () => [] });
    const map = createDefaultInputMap();
    map.keyboardSlot = 1;
    map.defaultJoyConMode = 'vertical';
    Input.loadMap(map);

    const json = Input.exportMapJson();
    Input.reset();
    Input.configureControllers({ hid: null, getGamepads: () => [] });
    Input.loadMapJson(json);

    expect(Input.keyboardSlot).toBe(1);
    expect(Input.defaultJoyConMode).toBe('vertical');
    expect(Input.isMapEnabled('gameplay')).toBe(true);
    expect(Input.isMapEnabled('ui')).toBe(false);
  });

  it('automatically updates Input in Engine.update() unless autoUpdateInput is false', () => {
    Input.configureControllers({ hid: null, getGamepads: () => [] });
    Input.defineAction({
      name: 'jump',
      type: 'button',
      bindings: [{ device: 'keyboard', key: 'space' }],
    }, 'gameplay');

    const engine = new Engine();
    expect(engine.autoUpdateInput).toBe(true);

    Keybord.keyDown[' '] = true;
    Mouse.mouseMovement.x = 12;
    engine.update(0.016);

    expect(Input.isActionPressed('jump')).toBe(true);
    // InputFrame.clear() ran at the end of Engine.update()
    expect(Mouse.mouseMovement.x).toBe(0);

    // Disable automatic input update
    engine.autoUpdateInput = false;
    Keybord.keyDown[' '] = false;
    Mouse.mouseMovement.x = 7;
    engine.update(0.016);

    // Input was NOT updated automatically and Mouse delta was NOT cleared
    expect(Input.isActionDown('jump')).toBe(true);
    expect(Mouse.mouseMovement.x).toBe(7);

    InputFrame.clear();
  });
});
