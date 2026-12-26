/**
 * @fileoverview Pure Nintendo Switch HID input report parser and subcommand builders.
 * Designed for zero allocations during `inputreport` handling.
 */
import type { SwitchDeviceKind, SwitchRawDeviceState } from './switch-types';

/** Nintendo Switch HID report IDs. */
export const SWITCH_REPORT_IDS = {
  subcommand: 0x01,
  rumbleOnly: 0x10,
  standardFull: 0x30,
  simpleHid: 0x3f,
} as const;

/** Nintendo Switch HID subcommand IDs (sent via output report 0x01). */
export const SWITCH_SUBCOMMANDS = {
  setInputReportMode: 0x03,
  setPlayerLights: 0x30,
  enableImu: 0x40,
  enableVibration: 0x48,
} as const;

/** Accelerometer scale factor in G per LSB (default ±8G sensitivity). */
export const SWITCH_ACCEL_G_PER_LSB = 0.000244;

/** Gyroscope scale factor in degrees per second per LSB (default ±2000 dps LSM6DS3 sensitivity). */
export const SWITCH_GYRO_DPS_PER_LSB = 0.070;

/** Neutral rumble data bytes required in output report 0x01 headers. */
const NEUTRAL_RUMBLE = [0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40] as const;

/** Default 12-bit analog center (half of 0..4095). */
const STICK_CENTER = 2048;

/** Typical 12-bit half-range for Joy-Con sticks. */
const JOYCON_STICK_HALF_RANGE = 1400;

/** Typical 12-bit half-range for Pro Controller sticks. */
const PRO_STICK_HALF_RANGE = 1600;

/** Simple HID hat-switch directions (0..7) mapped to native Switch X-right, Y-up axes. */
const SIMPLE_HAT_X = [0, 0.7071, 1, 0.7071, 0, -0.7071, -1, -0.7071] as const;
const SIMPLE_HAT_Y = [1, 0.7071, 0, -0.7071, -1, -0.7071, 0, 0.7071] as const;

/** Solid LED bitmasks for player slots 0..7 following Nintendo Switch conventions. */
const SLOT_LED_MASKS = [0x01, 0x03, 0x07, 0x0f, 0x09, 0x05, 0x0d, 0x06] as const;

function clampUnit(value: number): number {
  if (value < -1) return -1;
  if (value > 1) return 1;
  return value;
}

/** Normalizes a raw 12-bit Switch stick axis to [-1, 1] in native HID orientation (X-right, Y-up). */
export function normalizeSwitchStickAxis(raw12Bit: number, kind: SwitchDeviceKind): number {
  const halfRange = kind === 'pro' ? PRO_STICK_HALF_RANGE : JOYCON_STICK_HALF_RANGE;
  return clampUnit((raw12Bit - STICK_CENTER) / halfRange);
}

/**
 * Decodes a 3-byte packed 12-bit Switch stick block into native X/Y values in [-1, 1].
 * Byte layout: X = b0 | ((b1 & 0x0f) << 8), Y = (b1 >> 4) | (b2 << 4).
 */
export function decode12BitStick(
  b0: number,
  b1: number,
  b2: number,
  kind: SwitchDeviceKind,
): [number, number] {
  const rawX = b0 | ((b1 & 0x0f) << 8);
  const rawY = (b1 >> 4) | (b2 << 4);
  return [
    normalizeSwitchStickAxis(rawX, kind),
    normalizeSwitchStickAxis(rawY, kind),
  ];
}

/**
 * Parses a Standard Full Mode (0x30) input report payload into `out` without allocating.
 * Note: In WebHID, `event.data` excludes the reportId byte, so byte 0 is the report timer.
 */
export function parseInputReport30(
  data: DataView,
  out: SwitchRawDeviceState,
  kind: SwitchDeviceKind,
  timestamp = 0,
): boolean {
  if (data.byteLength < 11) return false;

  const batteryByte = data.getUint8(1);
  const rightButtons = data.getUint8(2);
  const sharedButtons = data.getUint8(3);
  const leftButtons = data.getUint8(4);

  out.batteryLevel = Math.min(4, (batteryByte >> 5) & 0x07);
  out.lastReportTimestamp = timestamp;

  // Byte 2: Right buttons
  out.y = (rightButtons & 0x01) !== 0;
  out.x = (rightButtons & 0x02) !== 0;
  out.b = (rightButtons & 0x04) !== 0;
  out.a = (rightButtons & 0x08) !== 0;
  out.r = (rightButtons & 0x40) !== 0;
  out.zr = (rightButtons & 0x80) !== 0;

  // Byte 3: Shared buttons
  out.minus = (sharedButtons & 0x01) !== 0;
  out.plus = (sharedButtons & 0x02) !== 0;
  out.stickR = (sharedButtons & 0x04) !== 0;
  out.stickL = (sharedButtons & 0x08) !== 0;
  out.home = (sharedButtons & 0x10) !== 0;
  out.capture = (sharedButtons & 0x20) !== 0;

  // Byte 4: Left buttons
  out.down = (leftButtons & 0x01) !== 0;
  out.up = (leftButtons & 0x02) !== 0;
  out.right = (leftButtons & 0x04) !== 0;
  out.left = (leftButtons & 0x08) !== 0;
  out.l = (leftButtons & 0x40) !== 0;
  out.zl = (leftButtons & 0x80) !== 0;

  // Side rail SL/SR live on byte 4 for Joy-Con L and byte 2 for Joy-Con R
  if (kind === 'joycon-l') {
    out.sr = (leftButtons & 0x10) !== 0;
    out.sl = (leftButtons & 0x20) !== 0;
  } else if (kind === 'joycon-r') {
    out.sr = (rightButtons & 0x10) !== 0;
    out.sl = (rightButtons & 0x20) !== 0;
  } else {
    out.sr = ((leftButtons | rightButtons) & 0x10) !== 0;
    out.sl = ((leftButtons | rightButtons) & 0x20) !== 0;
  }

  // Bytes 5..7: Left stick (12-bit X/Y)
  const l0 = data.getUint8(5);
  const l1 = data.getUint8(6);
  const l2 = data.getUint8(7);
  const lxRaw = l0 | ((l1 & 0x0f) << 8);
  const lyRaw = (l1 >> 4) | (l2 << 4);
  out.leftStickX = normalizeSwitchStickAxis(lxRaw, kind);
  out.leftStickY = normalizeSwitchStickAxis(lyRaw, kind);

  // Bytes 8..10: Right stick (12-bit X/Y)
  const r0 = data.getUint8(8);
  const r1 = data.getUint8(9);
  const r2 = data.getUint8(10);
  const rxRaw = r0 | ((r1 & 0x0f) << 8);
  const ryRaw = (r1 >> 4) | (r2 << 4);
  out.rightStickX = normalizeSwitchStickAxis(rxRaw, kind);
  out.rightStickY = normalizeSwitchStickAxis(ryRaw, kind);

  // Bytes 12..47: Up to 3 consecutive 12-byte IMU samples (6x int16 little-endian)
  const availableSamples = Math.min(3, Math.floor(Math.max(0, data.byteLength - 12) / 12));
  if (availableSamples > 0) {
    let sumAx = 0;
    let sumAy = 0;
    let sumAz = 0;
    let sumGx = 0;
    let sumGy = 0;
    let sumGz = 0;
    let anyNonZero = false;

    for (let s = 0; s < availableSamples; s++) {
      const base = 12 + s * 12;
      const ax = data.getInt16(base, true);
      const ay = data.getInt16(base + 2, true);
      const az = data.getInt16(base + 4, true);
      const gx = data.getInt16(base + 6, true);
      const gy = data.getInt16(base + 8, true);
      const gz = data.getInt16(base + 10, true);
      if (ax !== 0 || ay !== 0 || az !== 0 || gx !== 0 || gy !== 0 || gz !== 0) {
        anyNonZero = true;
      }
      sumAx += ax;
      sumAy += ay;
      sumAz += az;
      sumGx += gx;
      sumGy += gy;
      sumGz += gz;
    }

    if (anyNonZero) {
      const invCount = 1 / availableSamples;
      out.imuAvailable = true;
      out.imuSampleCount = availableSamples;
      out.accelX = sumAx * invCount * SWITCH_ACCEL_G_PER_LSB;
      out.accelY = sumAy * invCount * SWITCH_ACCEL_G_PER_LSB;
      out.accelZ = sumAz * invCount * SWITCH_ACCEL_G_PER_LSB;
      out.gyroX = sumGx * invCount * SWITCH_GYRO_DPS_PER_LSB;
      out.gyroY = sumGy * invCount * SWITCH_GYRO_DPS_PER_LSB;
      out.gyroZ = sumGz * invCount * SWITCH_GYRO_DPS_PER_LSB;
    }
  }

  return true;
}

/**
 * Parses a Simple HID Mode (0x3f) input report payload into `out` without allocating.
 * Used as a fallback before a controller switches to Standard Full Mode (0x30).
 */
export function parseInputReport3f(
  data: DataView,
  out: SwitchRawDeviceState,
  kind: SwitchDeviceKind,
  timestamp = 0,
): boolean {
  if (data.byteLength < 3) return false;

  const b0 = data.getUint8(0);
  const b1 = data.getUint8(1);
  const hat = data.getUint8(2) & 0x0f;

  out.lastReportTimestamp = timestamp;
  out.sl = (b0 & 0x10) !== 0;
  out.sr = (b0 & 0x20) !== 0;

  out.minus = (b1 & 0x01) !== 0;
  out.plus = (b1 & 0x02) !== 0;
  out.stickL = (b1 & 0x04) !== 0;
  out.stickR = (b1 & 0x08) !== 0;
  out.home = (b1 & 0x10) !== 0;
  out.capture = (b1 & 0x20) !== 0;

  const hatX = hat < 8 ? SIMPLE_HAT_X[hat] : 0;
  const hatY = hat < 8 ? SIMPLE_HAT_Y[hat] : 0;

  if (kind === 'joycon-l') {
    out.down = (b0 & 0x01) !== 0;
    out.right = (b0 & 0x02) !== 0;
    out.left = (b0 & 0x04) !== 0;
    out.up = (b0 & 0x08) !== 0;
    out.l = (b1 & 0x40) !== 0;
    out.zl = (b1 & 0x80) !== 0;
    // Simple HID reports the Joy-Con L hat already rotated horizontally; convert back to native vertical
    out.leftStickX = hatY;
    out.leftStickY = -hatX;
    out.rightStickX = 0;
    out.rightStickY = 0;
  } else {
    out.b = (b0 & 0x01) !== 0;
    out.a = (b0 & 0x02) !== 0;
    out.y = (b0 & 0x04) !== 0;
    out.x = (b0 & 0x08) !== 0;
    out.r = (b1 & 0x40) !== 0;
    out.zr = (b1 & 0x80) !== 0;
    if (kind === 'joycon-r') {
      out.leftStickX = 0;
      out.leftStickY = 0;
      // Simple HID reports the Joy-Con R hat already rotated horizontally; convert back to native vertical
      out.rightStickX = -hatY;
      out.rightStickY = hatX;
    } else {
      out.leftStickX = hatX;
      out.leftStickY = hatY;
      out.rightStickX = 0;
      out.rightStickY = 0;
    }
  }

  return true;
}

/**
 * Dispatches a Switch HID input report by reportId into `out`.
 * Returns true if the report was recognized and parsed.
 */
export function parseSwitchInputReport(
  reportId: number,
  data: DataView,
  out: SwitchRawDeviceState,
  kind: SwitchDeviceKind,
  timestamp = 0,
): boolean {
  if (reportId === SWITCH_REPORT_IDS.standardFull) {
    return parseInputReport30(data, out, kind, timestamp);
  }
  if (reportId === SWITCH_REPORT_IDS.simpleHid) {
    return parseInputReport3f(data, out, kind, timestamp);
  }
  return false;
}

/**
 * Converts a 0-based player slot index into a Switch player LED bitmask.
 * Negative slot indices turn all LEDs off (0x00).
 */
export function playerSlotToLedMask(slotIndex: number, flashing = false): number {
  if (slotIndex < 0) return 0x00;
  const solid = SLOT_LED_MASKS[slotIndex % SLOT_LED_MASKS.length];
  return flashing ? (solid << 4) & 0xf0 : solid;
}

/**
 * Builds the payload for output report 0x01 (rumble header + subcommand + arguments).
 */
export function buildSubcommandReport(
  packetCounter: number,
  subcommandId: number,
  args: ReadonlyArray<number> = [],
): Uint8Array<ArrayBuffer> {
  const payload = new Uint8Array(new ArrayBuffer(10 + args.length));
  payload[0] = packetCounter & 0x0f;
  for (let i = 0; i < NEUTRAL_RUMBLE.length; i++) {
    payload[1 + i] = NEUTRAL_RUMBLE[i];
  }
  payload[9] = subcommandId & 0xff;
  for (let i = 0; i < args.length; i++) {
    payload[10 + i] = args[i] & 0xff;
  }
  return payload;
}

/** Builds a subcommand payload to set the controller's input report mode (default 0x30). */
export function buildSetInputReportModeCommand(
  packetCounter: number,
  mode: number = SWITCH_REPORT_IDS.standardFull,
): Uint8Array<ArrayBuffer> {
  return buildSubcommandReport(packetCounter, SWITCH_SUBCOMMANDS.setInputReportMode, [mode]);
}

/** Builds a subcommand payload to set the player slot LEDs. */
export function buildSetPlayerLightsCommand(
  packetCounter: number,
  slotIndex: number,
  flashing = false,
): Uint8Array<ArrayBuffer> {
  return buildSubcommandReport(
    packetCounter,
    SWITCH_SUBCOMMANDS.setPlayerLights,
    [playerSlotToLedMask(slotIndex, flashing)],
  );
}

/** Builds a subcommand payload to enable or disable the 6-axis IMU (subcommand 0x40). */
export function buildEnableImuCommand(
  packetCounter: number,
  enabled: boolean,
): Uint8Array<ArrayBuffer> {
  return buildSubcommandReport(
    packetCounter,
    SWITCH_SUBCOMMANDS.enableImu,
    [enabled ? 0x01 : 0x00],
  );
}

/** Builds a subcommand payload to enable or disable HD Rumble vibration (subcommand 0x48). */
export function buildEnableVibrationCommand(
  packetCounter: number,
  enabled: boolean,
): Uint8Array<ArrayBuffer> {
  return buildSubcommandReport(
    packetCounter,
    SWITCH_SUBCOMMANDS.enableVibration,
    [enabled ? 0x01 : 0x00],
  );
}
