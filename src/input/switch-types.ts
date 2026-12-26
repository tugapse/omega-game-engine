/**
 * @fileoverview Core types, constants, and zero-allocation state helpers for Nintendo Switch controllers.
 */

/** Nintendo USB/Bluetooth Vendor ID. */
export const NINTENDO_VENDOR_ID = 0x057e;

/** Product IDs for supported Nintendo Switch controllers. */
export const SWITCH_PRODUCT_IDS = {
  joyConL: 0x2006,
  joyConR: 0x2007,
  proController: 0x2009,
} as const;

/** Physical Nintendo Switch controller device kind. */
export type SwitchDeviceKind = 'joycon-l' | 'joycon-r' | 'pro';

/** Active logical grip mode exposed for pairing/editor telemetry. */
export type SwitchGripMode = 'dual' | 'single-l' | 'single-r' | 'vertical-l' | 'vertical-r' | 'pro';

/** Orientation for a single standalone Joy-Con slot. */
export type SingleJoyConOrientation = 'horizontal' | 'vertical';

/**
 * Default mode applied when Joy-Cons are auto-assigned on connection:
 * - 'horizontal': each Joy-Con takes a free slot in sideways single mode ('single-l' / 'single-r')
 * - 'vertical': each Joy-Con takes a free slot in upright 1-handed mode ('vertical-l' / 'vertical-r')
 * - 'dual': complementary Joy-Con L + R auto-pair into a single 'dual' slot
 */
export type DefaultJoyConMode = 'horizontal' | 'vertical' | 'dual';

/** Active transport backing a controller slot. */
export type ControllerTransport = 'webhid' | 'gamepad' | 'none';

/** User-selectable transport preference per slot. */
export type SlotTransportPreference = 'auto' | 'webhid' | 'gamepad';

/** Normalized 2D stick axes in [-1, 1] (X-right, Y-down matching W3C Gamepad API). */
export interface StickAxes {
  x: number;
  y: number;
}

/** 3D vector used for IMU accelerometer (G) and gyroscope (deg/s) readings. */
export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/** Motion sensor state (accelerometer + gyroscope) aligned to the active grip mode. */
export interface ControllerMotionState {
  /** True when live IMU samples have been received from the controller. */
  available: boolean;
  /** Linear acceleration in G (1 G ≈ 9.80665 m/s²). */
  accel: Vec3Like;
  /** Angular velocity in degrees per second (deg/s). */
  gyro: Vec3Like;
  /** Number of IMU samples decoded in the latest HID report (typically 3 at 60Hz). */
  sampleCount: number;
}

/** Directional pad state (active in dual/pro modes). */
export interface DpadState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

/**
 * Canonical controller state consumed by game logic.
 * Normalized so gameplay code does not need to know the physical grip mode.
 * Stick coordinates follow X-right (+1 right) and Y-down (+1 down, -1 up).
 */
export interface CanonicalControllerState {
  connected: boolean;
  slotIndex: number;
  transport: ControllerTransport;
  /** Physical grip telemetry for pairing and editor UI only. */
  activeGrip: SwitchGripMode;

  // Face buttons
  south: boolean;
  east: boolean;
  west: boolean;
  north: boolean;

  // Shoulders & triggers
  shoulderL: boolean;
  shoulderR: boolean;
  triggerL: boolean;
  triggerR: boolean;

  // System buttons
  start: boolean;
  select: boolean;
  home: boolean;
  capture: boolean;

  // Stick press buttons
  stickL: boolean;
  stickR: boolean;

  // D-pad (dual/pro; always false in horizontal single Joy-Con modes)
  dpad: DpadState;

  // Analog sticks (X-right, Y-down in [-1, 1])
  leftStick: StickAxes;
  rightStick: StickAxes;

  // Motion sensors (IMU: accelerometer in G, gyroscope in deg/s)
  /** Primary IMU sensor for the slot (Pro, single Joy-Con, or Joy-Con R in dual mode). */
  motion: ControllerMotionState;
  /** Secondary IMU sensor (Joy-Con L in dual mode; unavailable in single/pro modes). */
  secondaryMotion: ControllerMotionState;
}

/**
 * Unmapped raw state parsed from a single physical Switch HID device.
 * Stick axes are in native Switch HID orientation (X-right, Y-up in [-1, 1]).
 */
export interface SwitchRawDeviceState {
  // Right face / Joy-Con R buttons
  a: boolean;
  b: boolean;
  x: boolean;
  y: boolean;
  r: boolean;
  zr: boolean;

  // Left face / Joy-Con L buttons
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  l: boolean;
  zl: boolean;

  // Side rail buttons (per Joy-Con)
  sl: boolean;
  sr: boolean;

  // Shared / system buttons
  plus: boolean;
  minus: boolean;
  home: boolean;
  capture: boolean;
  stickL: boolean;
  stickR: boolean;

  // Native HID stick values (X-right, Y-up in [-1, 1])
  leftStickX: number;
  leftStickY: number;
  rightStickX: number;
  rightStickY: number;

  // Native IMU readings (averaged over the 3 samples in report 0x30)
  imuAvailable: boolean;
  imuSampleCount: number;
  accelX: number;
  accelY: number;
  accelZ: number;
  gyroX: number;
  gyroY: number;
  gyroZ: number;

  // Device telemetry
  batteryLevel: number;
  lastReportTimestamp: number;
}

/** Metadata describing a connected WebHID Switch device. */
export interface SwitchDeviceInfo {
  id: string;
  kind: SwitchDeviceKind;
  productId: number;
  productName: string;
  connected: boolean;
}

/** Metadata describing a player slot assignment. */
export interface SwitchSlotInfo {
  slotIndex: number;
  connected: boolean;
  transport: ControllerTransport;
  transportPreference: SlotTransportPreference;
  activeGrip: SwitchGripMode;
  deviceIds: string[];
  gamepadIndex: number | null;
}

/** Minimal structural subset of WebHID HIDInputReportEvent for browser and test mocks. */
export interface HidInputReportEventLike {
  readonly device: HidDeviceLike;
  readonly reportId: number;
  readonly data: DataView;
  readonly timeStamp?: number;
}

/** Minimal structural subset of WebHID HIDConnectionEvent. */
export interface HidConnectionEventLike {
  readonly device: HidDeviceLike;
}

/** Minimal structural subset of WebHID HIDDevice for browser and test mocks. */
export interface HidDeviceLike {
  readonly vendorId: number;
  readonly productId: number;
  readonly productName: string;
  readonly opened: boolean;
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: BufferSource): Promise<void>;
  addEventListener(type: 'inputreport', listener: (event: HidInputReportEventLike) => void): void;
  removeEventListener(type: 'inputreport', listener: (event: HidInputReportEventLike) => void): void;
}

/** Minimal structural subset of navigator.hid for browser and test mocks. */
export interface HidLike {
  getDevices(): Promise<HidDeviceLike[]>;
  requestDevice(options: { filters: Array<{ vendorId?: number; productId?: number }> }): Promise<HidDeviceLike[]>;
  addEventListener(type: 'connect' | 'disconnect', listener: (event: HidConnectionEventLike) => void): void;
  removeEventListener(type: 'connect' | 'disconnect', listener: (event: HidConnectionEventLike) => void): void;
}

/** Minimal structural subset of W3C GamepadHapticActuator for fallback rumble. */
export interface GamepadHapticActuatorLike {
  playEffect?(
    type: string,
    params?: {
      startDelay?: number;
      duration?: number;
      weakMagnitude?: number;
      strongMagnitude?: number;
    },
  ): Promise<string>;
  reset?(): Promise<string>;
}

/** Minimal structural subset of a W3C Gamepad for fallback reading and test mocks. */
export interface GamepadLike {
  readonly id: string;
  readonly index: number;
  readonly connected: boolean;
  readonly mapping: string;
  readonly axes: ReadonlyArray<number>;
  readonly buttons: ReadonlyArray<{ readonly pressed: boolean; readonly value: number }>;
  readonly vibrationActuator?: GamepadHapticActuatorLike | null;
}

/** Identifies the Switch device kind from its USB/Bluetooth product ID, or null if unsupported. */
export function getSwitchDeviceKind(vendorId: number, productId: number): SwitchDeviceKind | null {
  if (vendorId !== NINTENDO_VENDOR_ID) return null;
  if (productId === SWITCH_PRODUCT_IDS.joyConL) return 'joycon-l';
  if (productId === SWITCH_PRODUCT_IDS.joyConR) return 'joycon-r';
  if (productId === SWITCH_PRODUCT_IDS.proController) return 'pro';
  return null;
}

/** Allocates a fresh neutral ControllerMotionState. */
export function createEmptyMotionState(): ControllerMotionState {
  return {
    available: false,
    accel: { x: 0, y: 0, z: 0 },
    gyro: { x: 0, y: 0, z: 0 },
    sampleCount: 0,
  };
}

/** Resets a ControllerMotionState in-place without allocating. */
export function resetMotionState(motion: ControllerMotionState): void {
  motion.available = false;
  motion.accel.x = 0;
  motion.accel.y = 0;
  motion.accel.z = 0;
  motion.gyro.x = 0;
  motion.gyro.y = 0;
  motion.gyro.z = 0;
  motion.sampleCount = 0;
}

/** Allocates a fresh canonical controller state initialized to neutral defaults. */
export function createEmptyControllerState(slotIndex = 0): CanonicalControllerState {
  return {
    connected: false,
    slotIndex,
    transport: 'none',
    activeGrip: 'pro',
    south: false,
    east: false,
    west: false,
    north: false,
    shoulderL: false,
    shoulderR: false,
    triggerL: false,
    triggerR: false,
    start: false,
    select: false,
    home: false,
    capture: false,
    stickL: false,
    stickR: false,
    dpad: { up: false, down: false, left: false, right: false },
    leftStick: { x: 0, y: 0 },
    rightStick: { x: 0, y: 0 },
    motion: createEmptyMotionState(),
    secondaryMotion: createEmptyMotionState(),
  };
}

/** Resets a canonical controller state in-place without allocating objects. */
export function resetControllerState(state: CanonicalControllerState): void {
  state.connected = false;
  state.transport = 'none';
  state.south = false;
  state.east = false;
  state.west = false;
  state.north = false;
  state.shoulderL = false;
  state.shoulderR = false;
  state.triggerL = false;
  state.triggerR = false;
  state.start = false;
  state.select = false;
  state.home = false;
  state.capture = false;
  state.stickL = false;
  state.stickR = false;
  state.dpad.up = false;
  state.dpad.down = false;
  state.dpad.left = false;
  state.dpad.right = false;
  state.leftStick.x = 0;
  state.leftStick.y = 0;
  state.rightStick.x = 0;
  state.rightStick.y = 0;
  resetMotionState(state.motion);
  resetMotionState(state.secondaryMotion);
}

/** Allocates a fresh raw HID device state initialized to neutral defaults. */
export function createEmptyRawDeviceState(): SwitchRawDeviceState {
  return {
    a: false,
    b: false,
    x: false,
    y: false,
    r: false,
    zr: false,
    up: false,
    down: false,
    left: false,
    right: false,
    l: false,
    zl: false,
    sl: false,
    sr: false,
    plus: false,
    minus: false,
    home: false,
    capture: false,
    stickL: false,
    stickR: false,
    leftStickX: 0,
    leftStickY: 0,
    rightStickX: 0,
    rightStickY: 0,
    imuAvailable: false,
    imuSampleCount: 0,
    accelX: 0,
    accelY: 0,
    accelZ: 0,
    gyroX: 0,
    gyroY: 0,
    gyroZ: 0,
    batteryLevel: 0,
    lastReportTimestamp: 0,
  };
}

/** Resets a raw HID device state in-place without allocating objects. */
export function resetRawDeviceState(state: SwitchRawDeviceState): void {
  state.a = false;
  state.b = false;
  state.x = false;
  state.y = false;
  state.r = false;
  state.zr = false;
  state.up = false;
  state.down = false;
  state.left = false;
  state.right = false;
  state.l = false;
  state.zl = false;
  state.sl = false;
  state.sr = false;
  state.plus = false;
  state.minus = false;
  state.home = false;
  state.capture = false;
  state.stickL = false;
  state.stickR = false;
  state.leftStickX = 0;
  state.leftStickY = 0;
  state.rightStickX = 0;
  state.rightStickY = 0;
  state.imuAvailable = false;
  state.imuSampleCount = 0;
  state.accelX = 0;
  state.accelY = 0;
  state.accelZ = 0;
  state.gyroX = 0;
  state.gyroY = 0;
  state.gyroZ = 0;
  state.batteryLevel = 0;
  state.lastReportTimestamp = 0;
}
