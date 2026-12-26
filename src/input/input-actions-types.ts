/**
 * @fileoverview Types for the unified, action-based static Input system.
 * Abstracts physical input sources (keyboard, mouse, WebHID Switch, Gamepad API)
 * behind logical actions grouped into activatable Action Maps.
 */
import type { SwitchCalibrationConfig } from './switch-calibration';
import type { DefaultJoyConMode } from './switch-types';

/** Canonical digital button names supported on controller bindings. */
export type CanonicalButtonName =
  | 'south'
  | 'east'
  | 'west'
  | 'north'
  | 'shoulderL'
  | 'shoulderR'
  | 'triggerL'
  | 'triggerR'
  | 'start'
  | 'select'
  | 'home'
  | 'capture'
  | 'stickL'
  | 'stickR'
  | 'dpadUp'
  | 'dpadDown'
  | 'dpadLeft'
  | 'dpadRight';

/** Canonical analog axis names supported on controller 1D axis bindings. */
export type CanonicalAxisName =
  | 'leftStickX'
  | 'leftStickY'
  | 'rightStickX'
  | 'rightStickY';

/** Canonical stick names supported on controller 2D vector bindings. */
export type CanonicalStickName = 'leftStick' | 'rightStick';

/** Keyboard key binding for a button action (case-insensitive key name, e.g. 'space', 'w', 'shift'). */
export interface KeyboardButtonBinding {
  device: 'keyboard';
  key: string;
  /** Optional player slot override (defaults to Input.keyboardSlot). */
  slot?: number;
}

/** Mouse button binding for a button action (0 = left, 1 = middle, 2 = right). */
export interface MouseButtonBinding {
  device: 'mouse';
  button: number;
  /** Optional player slot override (defaults to Input.keyboardSlot). */
  slot?: number;
}

/** Canonical controller button binding (works with WebHID Switch and Gamepad API). */
export interface ControllerButtonBinding {
  device: 'controller';
  button: CanonicalButtonName;
  /** Optional player slot filter; when omitted, matches whichever slot is being queried. */
  slot?: number;
}

/** Supported bindings for a digital button action. */
export type ButtonBinding =
  | KeyboardButtonBinding
  | MouseButtonBinding
  | ControllerButtonBinding;

/** Keyboard composite negative/positive binding for a 1D axis action. */
export interface KeyboardAxisBinding {
  device: 'keyboard';
  negative: string;
  positive: string;
  slot?: number;
}

/** Controller analog axis binding for a 1D axis action. */
export interface ControllerAxisBinding {
  device: 'controller';
  axis: CanonicalAxisName;
  invert?: boolean;
  scale?: number;
  slot?: number;
}

/** Controller digital button pair binding for a 1D axis action (e.g. triggerL / triggerR). */
export interface ControllerButtonAxisBinding {
  device: 'controller';
  negativeButton?: CanonicalButtonName;
  positiveButton?: CanonicalButtonName;
  slot?: number;
}

/** Mouse scroll or movement delta binding for a 1D axis action. */
export interface MouseAxisBinding {
  device: 'mouse';
  axis: 'moveX' | 'moveY' | 'wheelX' | 'wheelY';
  sensitivity?: number;
  invert?: boolean;
  slot?: number;
}

/** Supported bindings for a 1D axis action. */
export type AxisBinding =
  | KeyboardAxisBinding
  | ControllerAxisBinding
  | ControllerButtonAxisBinding
  | MouseAxisBinding;

/** Keyboard 4-way composite binding for a 2D vector action (normalized on diagonals). */
export interface KeyboardVector2Binding {
  device: 'keyboard';
  up: string;
  down: string;
  left: string;
  right: string;
  slot?: number;
}

/** Controller analog stick binding for a 2D vector action (X-right, Y-down). */
export interface ControllerStickBinding {
  device: 'controller';
  stick: CanonicalStickName;
  invertX?: boolean;
  invertY?: boolean;
  slot?: number;
}

/** Controller D-pad binding for a 2D vector action (X-right, Y-down). */
export interface ControllerDpadBinding {
  device: 'controller';
  dpad: true;
  slot?: number;
}

/** Mouse movement delta binding for a 2D vector action. */
export interface MouseDeltaBinding {
  device: 'mouse';
  delta: true;
  sensitivity?: number;
  invertX?: boolean;
  invertY?: boolean;
  slot?: number;
}

/** Supported bindings for a 2D vector action. */
export type Vector2Binding =
  | KeyboardVector2Binding
  | ControllerStickBinding
  | ControllerDpadBinding
  | MouseDeltaBinding;

/** Digital button action definition. */
export interface ButtonActionDefinition {
  name: string;
  type: 'button';
  bindings: ButtonBinding[];
}

/** 1D analog axis action definition. */
export interface AxisActionDefinition {
  name: string;
  type: 'axis';
  bindings: AxisBinding[];
}

/** 2D vector action definition. */
export interface Vector2ActionDefinition {
  name: string;
  type: 'vector2';
  bindings: Vector2Binding[];
}

/** Union of all logical input action definitions. */
export type InputActionDefinition =
  | ButtonActionDefinition
  | AxisActionDefinition
  | Vector2ActionDefinition;

/** A named context of actions (e.g. 'gameplay', 'ui', 'vehicle') that can be toggled at runtime. */
export interface InputActionMapConfig {
  /** Whether this map starts enabled when loaded (default true). */
  enabled?: boolean;
  /** Actions belonging to this map. */
  actions: InputActionDefinition[];
}

/** Versioned, project-persistable JSON configuration for the unified Input system. */
export interface InputMapConfig {
  version: 1;
  /** Default slot that receives keyboard and mouse bindings without an explicit `slot` (default 0). */
  keyboardSlot?: number;
  /** Default grip mode when Joy-Cons connect automatically ('horizontal' | 'vertical' | 'dual'). */
  defaultJoyConMode?: DefaultJoyConMode;
  /** Named action maps. */
  maps: Record<string, InputActionMapConfig>;
  /** Optional Switch/Gamepad controller calibration embedded in the same config file. */
  calibration?: SwitchCalibrationConfig;
}
