/**
 * @fileoverview W3C Gamepad API fallback mapper into the canonical Nintendo Switch controller contract.
 * Mutates the destination state in-place for zero per-frame allocations.
 */
import { applyStickCalibration, type SwitchCalibrationProfile } from './switch-calibration';
import {
  resetMotionState,
  type CanonicalControllerState,
  type GamepadLike,
  type SwitchGripMode,
} from './switch-types';

function isButtonPressed(gamepad: GamepadLike, index: number): boolean {
  const btn = gamepad.buttons[index];
  return btn !== undefined && (btn.pressed || btn.value > 0.5);
}

/**
 * Infers the logical grip telemetry from a Gamepad API device identifier string.
 */
export function inferGamepadGrip(gamepad: GamepadLike): SwitchGripMode {
  const id = gamepad.id.toLowerCase();
  if (id.includes('joy-con') && (id.includes('l+r') || id.includes('dual') || id.includes('combined'))) {
    return 'dual';
  }
  if (id.includes('joy-con (l)') || id.includes('joy-con l')) {
    return 'single-l';
  }
  if (id.includes('joy-con (r)') || id.includes('joy-con r')) {
    return 'single-r';
  }
  return 'pro';
}

/**
 * Maps a W3C Gamepad API snapshot into a CanonicalControllerState without allocating.
 * Expects standard gamepad button indices (0..17) and Y-down stick axes (0..3).
 */
export function mapGamepadToCanonical(
  gamepad: GamepadLike,
  calibration: SwitchCalibrationProfile,
  out: CanonicalControllerState,
): void {
  out.connected = gamepad.connected;
  out.transport = 'gamepad';
  out.activeGrip = inferGamepadGrip(gamepad);

  out.south = isButtonPressed(gamepad, 0);
  out.east = isButtonPressed(gamepad, 1);
  out.west = isButtonPressed(gamepad, 2);
  out.north = isButtonPressed(gamepad, 3);

  out.shoulderL = isButtonPressed(gamepad, 4);
  out.shoulderR = isButtonPressed(gamepad, 5);
  out.triggerL = isButtonPressed(gamepad, 6);
  out.triggerR = isButtonPressed(gamepad, 7);

  out.select = isButtonPressed(gamepad, 8);
  out.start = isButtonPressed(gamepad, 9);
  out.stickL = isButtonPressed(gamepad, 10);
  out.stickR = isButtonPressed(gamepad, 11);

  out.dpad.up = isButtonPressed(gamepad, 12);
  out.dpad.down = isButtonPressed(gamepad, 13);
  out.dpad.left = isButtonPressed(gamepad, 14);
  out.dpad.right = isButtonPressed(gamepad, 15);

  out.home = isButtonPressed(gamepad, 16);
  out.capture = isButtonPressed(gamepad, 17);

  const lx = gamepad.axes[0] ?? 0;
  const ly = gamepad.axes[1] ?? 0;
  const rx = gamepad.axes[2] ?? 0;
  const ry = gamepad.axes[3] ?? 0;

  applyStickCalibration(lx, ly, calibration.leftStick, out.leftStick);
  applyStickCalibration(rx, ry, calibration.rightStick, out.rightStick);
  resetMotionState(out.motion);
  resetMotionState(out.secondaryMotion);
}

/** Safely reads connected gamepads from the browser Gamepad API when available. */
export function getBrowserGamepads(): ReadonlyArray<GamepadLike | null> {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return [];
  }
  const raw = navigator.getGamepads();
  return raw ? Array.from(raw) : [];
}
