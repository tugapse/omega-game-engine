/**
 * @fileoverview Pure zero-allocation evaluators for unified Input action bindings
 * across keyboard, mouse, and canonical controllers (WebHID Switch + Gamepad API).
 */
import { Keybord, Mouse } from '../core/input';
import type {
  AxisBinding,
  ButtonBinding,
  CanonicalAxisName,
  CanonicalButtonName,
  Vector2Binding,
} from './input-actions-types';
import type { CanonicalControllerState, StickAxes } from './switch-types';

/** Normalizes friendly key aliases (e.g. 'space' -> ' ') to match Keybord.isKeyDown. */
export function normalizeKeyName(key: string): string {
  const lower = key.toLowerCase();
  if (lower === 'space' || lower === 'spacebar') return ' ';
  return lower;
}

/** Reads a canonical digital button from a CanonicalControllerState. */
export function readCanonicalButton(
  controller: Readonly<CanonicalControllerState>,
  button: CanonicalButtonName,
): boolean {
  if (!controller.connected) return false;
  switch (button) {
    case 'south': return controller.south;
    case 'east': return controller.east;
    case 'west': return controller.west;
    case 'north': return controller.north;
    case 'shoulderL': return controller.shoulderL;
    case 'shoulderR': return controller.shoulderR;
    case 'triggerL': return controller.triggerL;
    case 'triggerR': return controller.triggerR;
    case 'start': return controller.start;
    case 'select': return controller.select;
    case 'home': return controller.home;
    case 'capture': return controller.capture;
    case 'stickL': return controller.stickL;
    case 'stickR': return controller.stickR;
    case 'dpadUp': return controller.dpad.up;
    case 'dpadDown': return controller.dpad.down;
    case 'dpadLeft': return controller.dpad.left;
    case 'dpadRight': return controller.dpad.right;
  }
}

/** Reads a canonical analog axis from a CanonicalControllerState. */
export function readCanonicalAxis(
  controller: Readonly<CanonicalControllerState>,
  axis: CanonicalAxisName,
): number {
  if (!controller.connected) return 0;
  switch (axis) {
    case 'leftStickX': return controller.leftStick.x;
    case 'leftStickY': return controller.leftStick.y;
    case 'rightStickX': return controller.rightStick.x;
    case 'rightStickY': return controller.rightStick.y;
  }
}

/** Evaluates all bindings of a button action for a specific slot (logical OR). */
export function evaluateButtonBindings(
  bindings: ReadonlyArray<ButtonBinding>,
  slotIndex: number,
  keyboardSlot: number,
  controller: Readonly<CanonicalControllerState>,
): boolean {
  for (let i = 0; i < bindings.length; i++) {
    const b = bindings[i];
    if (b.device === 'keyboard') {
      const targetSlot = b.slot ?? keyboardSlot;
      if (targetSlot === slotIndex && Keybord.isKeyDown(normalizeKeyName(b.key))) {
        return true;
      }
    } else if (b.device === 'mouse') {
      const targetSlot = b.slot ?? keyboardSlot;
      if (targetSlot === slotIndex && Mouse.isMouseButtonDown(b.button)) {
        return true;
      }
    } else if (b.device === 'controller') {
      if ((b.slot === undefined || b.slot === slotIndex) && readCanonicalButton(controller, b.button)) {
        return true;
      }
    }
  }
  return false;
}

/** Evaluates all bindings of a 1D axis action for a specific slot (highest magnitude wins). */
export function evaluateAxisBindings(
  bindings: ReadonlyArray<AxisBinding>,
  slotIndex: number,
  keyboardSlot: number,
  controller: Readonly<CanonicalControllerState>,
): number {
  let best = 0;
  let bestAbs = 0;

  for (let i = 0; i < bindings.length; i++) {
    const b = bindings[i];
    let value = 0;

    if (b.device === 'keyboard') {
      const targetSlot = b.slot ?? keyboardSlot;
      if (targetSlot === slotIndex) {
        const neg = Keybord.isKeyDown(normalizeKeyName(b.negative)) ? 1 : 0;
        const pos = Keybord.isKeyDown(normalizeKeyName(b.positive)) ? 1 : 0;
        value = pos - neg;
      }
    } else if (b.device === 'mouse') {
      const targetSlot = b.slot ?? keyboardSlot;
      if (targetSlot === slotIndex) {
        const sens = b.sensitivity ?? 1;
        if (b.axis === 'moveX') value = Mouse.mouseMovement.x * sens;
        else if (b.axis === 'moveY') value = Mouse.mouseMovement.y * sens;
        else if (b.axis === 'wheelX') value = Mouse.wheelX * sens;
        else if (b.axis === 'wheelY') value = Mouse.wheelY * sens;
        if (b.invert) value = -value;
      }
    } else if (b.device === 'controller') {
      if (b.slot === undefined || b.slot === slotIndex) {
        if ('axis' in b) {
          value = readCanonicalAxis(controller, b.axis) * (b.scale ?? 1);
          if (b.invert) value = -value;
        } else {
          const neg = b.negativeButton && readCanonicalButton(controller, b.negativeButton) ? 1 : 0;
          const pos = b.positiveButton && readCanonicalButton(controller, b.positiveButton) ? 1 : 0;
          value = pos - neg;
        }
      }
    }

    const abs = Math.abs(value);
    if (abs > bestAbs) {
      bestAbs = abs;
      best = value;
    }
  }

  return best;
}

/**
 * Evaluates all bindings of a 2D vector action for a specific slot (highest magnitude wins),
 * writing into `out` without allocating. Follows X-right, Y-down convention.
 */
export function evaluateVector2Bindings(
  bindings: ReadonlyArray<Vector2Binding>,
  slotIndex: number,
  keyboardSlot: number,
  controller: Readonly<CanonicalControllerState>,
  out: StickAxes,
): void {
  let bestX = 0;
  let bestY = 0;
  let bestMagSq = 0;

  for (let i = 0; i < bindings.length; i++) {
    const b = bindings[i];
    let x = 0;
    let y = 0;

    if (b.device === 'keyboard') {
      const targetSlot = b.slot ?? keyboardSlot;
      if (targetSlot === slotIndex) {
        const left = Keybord.isKeyDown(normalizeKeyName(b.left)) ? 1 : 0;
        const right = Keybord.isKeyDown(normalizeKeyName(b.right)) ? 1 : 0;
        const up = Keybord.isKeyDown(normalizeKeyName(b.up)) ? 1 : 0;
        const down = Keybord.isKeyDown(normalizeKeyName(b.down)) ? 1 : 0;
        x = right - left;
        y = down - up; // Y-down matches canonical controller sticks
        const len = Math.hypot(x, y);
        if (len > 1) {
          x /= len;
          y /= len;
        }
      }
    } else if (b.device === 'mouse') {
      const targetSlot = b.slot ?? keyboardSlot;
      if (targetSlot === slotIndex && b.delta) {
        const sens = b.sensitivity ?? 1;
        x = Mouse.mouseMovement.x * sens * (b.invertX ? -1 : 1);
        y = Mouse.mouseMovement.y * sens * (b.invertY ? -1 : 1);
      }
    } else if (b.device === 'controller') {
      if ((b.slot === undefined || b.slot === slotIndex) && controller.connected) {
        if ('stick' in b) {
          const s = b.stick === 'leftStick' ? controller.leftStick : controller.rightStick;
          x = b.invertX ? -s.x : s.x;
          y = b.invertY ? -s.y : s.y;
        } else if (b.dpad) {
          x = (controller.dpad.right ? 1 : 0) - (controller.dpad.left ? 1 : 0);
          y = (controller.dpad.down ? 1 : 0) - (controller.dpad.up ? 1 : 0);
          const len = Math.hypot(x, y);
          if (len > 1) {
            x /= len;
            y /= len;
          }
        }
      }
    }

    const magSq = x * x + y * y;
    if (magSq > bestMagSq) {
      bestMagSq = magSq;
      bestX = x;
      bestY = y;
    }
  }

  out.x = bestX;
  out.y = bestY;
}
