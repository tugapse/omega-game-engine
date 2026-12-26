/**
 * @fileoverview Pure logical mapper from raw Switch HID states to the canonical controller contract.
 * All functions mutate the target CanonicalControllerState in-place to avoid per-frame allocations.
 *
 * Stick coordinate convention: X-right (+1 right), Y-down (+1 down, -1 up), matching W3C Gamepad API.
 */
import {
  applyGyroCalibration,
  applyStickCalibration,
  type GyroCalibration,
  type SwitchCalibrationProfile,
} from './switch-calibration';
import {
  resetMotionState,
  type CanonicalControllerState,
  type ControllerMotionState,
  type SwitchRawDeviceState,
} from './switch-types';

/**
 * Maps raw IMU accelerometer/gyroscope samples into a ControllerMotionState without allocating.
 *
 * Modes:
 * - 'upright-left' / 'pro': native sensor axes (X, Y, Z)
 * - 'upright-right': Joy-Con R sensor is mounted mirrored on Y/Z relative to Joy-Con L -> (X, -Y, -Z)
 * - 'horizontal-left': rotated 90 deg CCW -> (-Y, X, Z)
 * - 'horizontal-right': Joy-Con R mirrored + rotated 90 deg CW -> (-Y, -X, -Z)
 */
function mapImuToMotion(
  raw: SwitchRawDeviceState,
  orientation: 'pro' | 'upright-left' | 'upright-right' | 'horizontal-left' | 'horizontal-right',
  gyroCalibration: GyroCalibration | undefined,
  out: ControllerMotionState,
): void {
  if (!raw.imuAvailable) {
    resetMotionState(out);
    return;
  }

  let ax = raw.accelX;
  let ay = raw.accelY;
  let az = raw.accelZ;
  let gx = raw.gyroX;
  let gy = raw.gyroY;
  let gz = raw.gyroZ;

  if (orientation === 'upright-right') {
    ay = -ay;
    az = -az;
    gy = -gy;
    gz = -gz;
  } else if (orientation === 'horizontal-left') {
    const nx = -ay;
    const ny = ax;
    ax = nx;
    ay = ny;
    const ngx = -gy;
    const ngy = gx;
    gx = ngx;
    gy = ngy;
  } else if (orientation === 'horizontal-right') {
    const nx = -ay;
    const ny = -ax;
    ax = nx;
    ay = ny;
    az = -az;
    const ngx = -gy;
    const ngy = -gx;
    gx = ngx;
    gy = ngy;
    gz = -gz;
  }

  out.available = true;
  out.sampleCount = raw.imuSampleCount;
  out.accel.x = ax;
  out.accel.y = ay;
  out.accel.z = az;
  applyGyroCalibration(gx, gy, gz, gyroCalibration, out.gyro);
}

/**
 * Maps a Nintendo Switch Pro Controller raw state to the canonical state.
 */
export function mapProToCanonical(
  raw: SwitchRawDeviceState,
  calibration: SwitchCalibrationProfile,
  out: CanonicalControllerState,
): void {
  out.connected = true;
  out.transport = 'webhid';
  out.activeGrip = 'pro';

  out.south = raw.b;
  out.east = raw.a;
  out.west = raw.y;
  out.north = raw.x;

  out.shoulderL = raw.l;
  out.shoulderR = raw.r;
  out.triggerL = raw.zl;
  out.triggerR = raw.zr;

  out.start = raw.plus;
  out.select = raw.minus;
  out.home = raw.home;
  out.capture = raw.capture;

  out.stickL = raw.stickL;
  out.stickR = raw.stickR;

  out.dpad.up = raw.up;
  out.dpad.down = raw.down;
  out.dpad.left = raw.left;
  out.dpad.right = raw.right;

  // Invert native Switch HID Y-up to canonical Y-down
  applyStickCalibration(raw.leftStickX, -raw.leftStickY, calibration.leftStick, out.leftStick);
  applyStickCalibration(raw.rightStickX, -raw.rightStickY, calibration.rightStick, out.rightStick);

  mapImuToMotion(raw, 'pro', calibration.gyro, out.motion);
  resetMotionState(out.secondaryMotion);
}

/**
 * Maps a combined Joy-Con L + Joy-Con R pair (`dual` mode) to a single canonical state.
 */
export function mapDualToCanonical(
  leftRaw: SwitchRawDeviceState,
  rightRaw: SwitchRawDeviceState,
  calibration: SwitchCalibrationProfile,
  out: CanonicalControllerState,
): void {
  out.connected = true;
  out.transport = 'webhid';
  out.activeGrip = 'dual';

  out.south = rightRaw.b;
  out.east = rightRaw.a;
  out.west = rightRaw.y;
  out.north = rightRaw.x;

  out.shoulderL = leftRaw.l;
  out.shoulderR = rightRaw.r;
  out.triggerL = leftRaw.zl;
  out.triggerR = rightRaw.zr;

  out.start = rightRaw.plus;
  out.select = leftRaw.minus;
  out.home = rightRaw.home;
  out.capture = leftRaw.capture;

  out.stickL = leftRaw.stickL;
  out.stickR = rightRaw.stickR;

  out.dpad.up = leftRaw.up;
  out.dpad.down = leftRaw.down;
  out.dpad.left = leftRaw.left;
  out.dpad.right = leftRaw.right;

  // Invert native Switch HID Y-up to canonical Y-down
  applyStickCalibration(leftRaw.leftStickX, -leftRaw.leftStickY, calibration.leftStick, out.leftStick);
  applyStickCalibration(rightRaw.rightStickX, -rightRaw.rightStickY, calibration.rightStick, out.rightStick);

  // Primary motion uses Joy-Con R (dominant hand), secondary exposes Joy-Con L
  mapImuToMotion(rightRaw, 'upright-right', calibration.gyro, out.motion);
  mapImuToMotion(leftRaw, 'upright-left', calibration.gyro, out.secondaryMotion);
}

/**
 * Maps a single Joy-Con L held horizontally (SL/SR rail on top, stick on the left) to the canonical state.
 *
 * Face buttons (90 deg CCW physical rotation):
 * - Left  -> south
 * - Down  -> east
 * - Up    -> west
 * - Right -> north
 *
 * Stick rotation (90 deg CCW from native Y-up to canonical Y-down):
 * - Horizontal right = native down (rawY < 0)  => rotX = -rawY
 * - Horizontal down  = native left (rawX < 0)  => rotY = -rawX
 */
export function mapSingleLeftToCanonical(
  raw: SwitchRawDeviceState,
  calibration: SwitchCalibrationProfile,
  out: CanonicalControllerState,
): void {
  out.connected = true;
  out.transport = 'webhid';
  out.activeGrip = 'single-l';

  out.south = raw.left;
  out.east = raw.down;
  out.west = raw.up;
  out.north = raw.right;

  out.shoulderL = raw.sl;
  out.shoulderR = raw.sr;
  out.triggerL = raw.l;
  out.triggerR = raw.zl;

  out.start = raw.minus;
  out.select = false;
  out.home = false;
  out.capture = raw.capture;

  out.stickL = raw.stickL;
  out.stickR = false;

  out.dpad.up = false;
  out.dpad.down = false;
  out.dpad.left = false;
  out.dpad.right = false;

  const rotX = -raw.leftStickY;
  const rotY = -raw.leftStickX;
  applyStickCalibration(rotX, rotY, calibration.leftStick, out.leftStick);
  out.rightStick.x = 0;
  out.rightStick.y = 0;

  mapImuToMotion(raw, 'horizontal-left', calibration.gyro, out.motion);
  resetMotionState(out.secondaryMotion);
}

/**
 * Maps a single Joy-Con R held horizontally (SL/SR rail on top, stick on the left) to the canonical state.
 *
 * Face buttons (90 deg CW physical rotation):
 * - A -> south
 * - X -> east
 * - B -> west
 * - Y -> north
 *
 * Stick rotation (90 deg CW from native Y-up to canonical Y-down):
 * - Horizontal right = native up (rawY > 0)    => rotX = +rawY
 * - Horizontal down  = native right (rawX > 0) => rotY = +rawX
 */
export function mapSingleRightToCanonical(
  raw: SwitchRawDeviceState,
  calibration: SwitchCalibrationProfile,
  out: CanonicalControllerState,
): void {
  out.connected = true;
  out.transport = 'webhid';
  out.activeGrip = 'single-r';

  out.south = raw.a;
  out.east = raw.x;
  out.west = raw.b;
  out.north = raw.y;

  out.shoulderL = raw.sl;
  out.shoulderR = raw.sr;
  out.triggerL = raw.r;
  out.triggerR = raw.zr;

  out.start = raw.plus;
  out.select = false;
  out.home = raw.home;
  out.capture = false;

  out.stickL = raw.stickR;
  out.stickR = false;

  out.dpad.up = false;
  out.dpad.down = false;
  out.dpad.left = false;
  out.dpad.right = false;

  const rotX = raw.rightStickY;
  const rotY = raw.rightStickX;
  applyStickCalibration(rotX, rotY, calibration.leftStick, out.leftStick);
  out.rightStick.x = 0;
  out.rightStick.y = 0;

  mapImuToMotion(raw, 'horizontal-right', calibration.gyro, out.motion);
  resetMotionState(out.secondaryMotion);
}

/**
 * Maps a single Joy-Con L held vertically (one-handed upright mode, e.g. 2-player golf).
 *
 * Face buttons (upright D-pad): Down -> south, Right -> east, Left -> west, Up -> north.
 * Stick: unrotated native stick converted to canonical Y-down on `leftStick`.
 */
export function mapVerticalLeftToCanonical(
  raw: SwitchRawDeviceState,
  calibration: SwitchCalibrationProfile,
  out: CanonicalControllerState,
): void {
  out.connected = true;
  out.transport = 'webhid';
  out.activeGrip = 'vertical-l';

  out.south = raw.down;
  out.east = raw.right;
  out.west = raw.left;
  out.north = raw.up;

  out.shoulderL = raw.l;
  out.triggerL = raw.zl;
  out.shoulderR = raw.sl;
  out.triggerR = raw.sr;

  out.start = raw.minus;
  out.select = false;
  out.home = false;
  out.capture = raw.capture;

  out.stickL = raw.stickL;
  out.stickR = false;

  out.dpad.up = raw.up;
  out.dpad.down = raw.down;
  out.dpad.left = raw.left;
  out.dpad.right = raw.right;

  applyStickCalibration(raw.leftStickX, -raw.leftStickY, calibration.leftStick, out.leftStick);
  out.rightStick.x = 0;
  out.rightStick.y = 0;

  mapImuToMotion(raw, 'upright-left', calibration.gyro, out.motion);
  resetMotionState(out.secondaryMotion);
}

/**
 * Maps a single Joy-Con R held vertically (one-handed upright mode, e.g. 2-player golf).
 *
 * Face buttons (upright ABXY): B -> south, A -> east, Y -> west, X -> north.
 * Stick: unrotated native stick converted to canonical Y-down on `leftStick`.
 */
export function mapVerticalRightToCanonical(
  raw: SwitchRawDeviceState,
  calibration: SwitchCalibrationProfile,
  out: CanonicalControllerState,
): void {
  out.connected = true;
  out.transport = 'webhid';
  out.activeGrip = 'vertical-r';

  out.south = raw.b;
  out.east = raw.a;
  out.west = raw.y;
  out.north = raw.x;

  out.shoulderL = raw.sl;
  out.triggerL = raw.sr;
  out.shoulderR = raw.r;
  out.triggerR = raw.zr;

  out.start = raw.plus;
  out.select = false;
  out.home = raw.home;
  out.capture = false;

  out.stickL = raw.stickR;
  out.stickR = false;

  out.dpad.up = false;
  out.dpad.down = false;
  out.dpad.left = false;
  out.dpad.right = false;

  applyStickCalibration(raw.rightStickX, -raw.rightStickY, calibration.leftStick, out.leftStick);
  out.rightStick.x = 0;
  out.rightStick.y = 0;

  mapImuToMotion(raw, 'upright-right', calibration.gyro, out.motion);
  resetMotionState(out.secondaryMotion);
}
