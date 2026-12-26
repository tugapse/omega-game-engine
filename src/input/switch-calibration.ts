/**
 * @fileoverview Project-persisted calibration schema, JSON parsing, profile resolution,
 * and zero-allocation stick calibration (drift offsets, axis inversion, radial deadzone).
 */
import type { StickAxes, SwitchDeviceKind, Vec3Like } from './switch-types';

/** Calibration settings for the gyroscope (bias offsets and noise deadzone in deg/s). */
export interface GyroCalibration {
  /** Noise deadzone in degrees per second (>= 0). */
  deadzone: number;
  /** Resting bias subtracted from gyro X (deg/s). */
  offsetX: number;
  /** Resting bias subtracted from gyro Y (deg/s). */
  offsetY: number;
  /** Resting bias subtracted from gyro Z (deg/s). */
  offsetZ: number;
}

/** Calibration settings for a single analog stick. */
export interface StickCalibration {
  /** Radial deadzone threshold in [0, 0.95]. */
  deadzone: number;
  /** Drift offset subtracted from the stick X axis before inversion and deadzone. */
  offsetX: number;
  /** Drift offset subtracted from the stick Y axis before inversion and deadzone. */
  offsetY: number;
  /** Inverts the X axis when true. */
  invertX: boolean;
  /** Inverts the Y axis when true. */
  invertY: boolean;
}

/** Calibration profile covering both logical sticks and optional gyroscope bias. */
export interface SwitchCalibrationProfile {
  leftStick: StickCalibration;
  rightStick: StickCalibration;
  gyro?: GyroCalibration;
}

/** Partial override for a calibration profile. */
export interface SwitchCalibrationProfileOverride {
  leftStick?: Partial<StickCalibration>;
  rightStick?: Partial<StickCalibration>;
  gyro?: Partial<GyroCalibration>;
}

/**
 * Versioned calibration configuration persisted in the project (JSON).
 * Overrides merge in order: defaultProfile -> byKind -> bySlot -> byDeviceId.
 */
export interface SwitchCalibrationConfig {
  version: 1;
  defaultProfile: SwitchCalibrationProfile;
  byKind?: Partial<Record<SwitchDeviceKind, SwitchCalibrationProfileOverride>>;
  bySlot?: Record<string, SwitchCalibrationProfileOverride>;
  byDeviceId?: Record<string, SwitchCalibrationProfileOverride>;
}

/** Lookup key for resolving a calibration profile. */
export interface CalibrationLookup {
  deviceId?: string;
  deviceKind?: SwitchDeviceKind;
  slotIndex?: number;
}

/** Default neutral stick calibration. */
export const DEFAULT_STICK_CALIBRATION: Readonly<StickCalibration> = Object.freeze({
  deadzone: 0.12,
  offsetX: 0,
  offsetY: 0,
  invertX: false,
  invertY: false,
});

/** Creates a mutable copy of a stick calibration. */
export function cloneStickCalibration(source: StickCalibration = DEFAULT_STICK_CALIBRATION): StickCalibration {
  return {
    deadzone: clampDeadzone(source.deadzone),
    offsetX: finiteOr(source.offsetX, 0),
    offsetY: finiteOr(source.offsetY, 0),
    invertX: Boolean(source.invertX),
    invertY: Boolean(source.invertY),
  };
}

/** Default neutral gyro calibration. */
export const DEFAULT_GYRO_CALIBRATION: Readonly<GyroCalibration> = Object.freeze({
  deadzone: 0.5,
  offsetX: 0,
  offsetY: 0,
  offsetZ: 0,
});

/** Creates a mutable copy of a gyro calibration. */
export function cloneGyroCalibration(source: GyroCalibration = DEFAULT_GYRO_CALIBRATION): GyroCalibration {
  return {
    deadzone: Math.max(0, finiteOr(source.deadzone, DEFAULT_GYRO_CALIBRATION.deadzone)),
    offsetX: finiteOr(source.offsetX, 0),
    offsetY: finiteOr(source.offsetY, 0),
    offsetZ: finiteOr(source.offsetZ, 0),
  };
}

/** Creates a default calibration profile. */
export function createDefaultCalibrationProfile(): SwitchCalibrationProfile {
  return {
    leftStick: cloneStickCalibration(),
    rightStick: cloneStickCalibration(),
    gyro: cloneGyroCalibration(),
  };
}

/** Creates a default version-1 calibration config suitable for project persistence. */
export function createDefaultCalibrationConfig(): SwitchCalibrationConfig {
  return {
    version: 1,
    defaultProfile: createDefaultCalibrationProfile(),
    byKind: {},
    bySlot: {},
    byDeviceId: {},
  };
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clampDeadzone(value: unknown): number {
  const n = finiteOr(value, DEFAULT_STICK_CALIBRATION.deadzone);
  if (n < 0) return 0;
  if (n > 0.95) return 0.95;
  return n;
}

function clampAxis(value: number): number {
  if (value < -1) return -1;
  if (value > 1) return 1;
  return value;
}

function sanitizeStickOverride(raw: unknown): Partial<StickCalibration> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const result: Partial<StickCalibration> = {};
  if (typeof obj.deadzone === 'number' && Number.isFinite(obj.deadzone)) {
    result.deadzone = clampDeadzone(obj.deadzone);
  }
  if (typeof obj.offsetX === 'number' && Number.isFinite(obj.offsetX)) {
    result.offsetX = obj.offsetX;
  }
  if (typeof obj.offsetY === 'number' && Number.isFinite(obj.offsetY)) {
    result.offsetY = obj.offsetY;
  }
  if (typeof obj.invertX === 'boolean') {
    result.invertX = obj.invertX;
  }
  if (typeof obj.invertY === 'boolean') {
    result.invertY = obj.invertY;
  }
  return result;
}

function sanitizeGyroOverride(raw: unknown): Partial<GyroCalibration> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const result: Partial<GyroCalibration> = {};
  if (typeof obj.deadzone === 'number' && Number.isFinite(obj.deadzone)) {
    result.deadzone = Math.max(0, obj.deadzone);
  }
  if (typeof obj.offsetX === 'number' && Number.isFinite(obj.offsetX)) {
    result.offsetX = obj.offsetX;
  }
  if (typeof obj.offsetY === 'number' && Number.isFinite(obj.offsetY)) {
    result.offsetY = obj.offsetY;
  }
  if (typeof obj.offsetZ === 'number' && Number.isFinite(obj.offsetZ)) {
    result.offsetZ = obj.offsetZ;
  }
  return result;
}

function sanitizeProfileOverride(raw: unknown): SwitchCalibrationProfileOverride | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const leftStick = sanitizeStickOverride(obj.leftStick);
  const rightStick = sanitizeStickOverride(obj.rightStick);
  const gyro = sanitizeGyroOverride(obj.gyro);
  if (!leftStick && !rightStick && !gyro) return undefined;
  const out: SwitchCalibrationProfileOverride = {};
  if (leftStick) out.leftStick = leftStick;
  if (rightStick) out.rightStick = rightStick;
  if (gyro) out.gyro = gyro;
  return out;
}

function mergeStick(base: StickCalibration, override?: Partial<StickCalibration>): StickCalibration {
  if (!override) return cloneStickCalibration(base);
  return {
    deadzone: override.deadzone !== undefined ? clampDeadzone(override.deadzone) : base.deadzone,
    offsetX: override.offsetX !== undefined ? finiteOr(override.offsetX, base.offsetX) : base.offsetX,
    offsetY: override.offsetY !== undefined ? finiteOr(override.offsetY, base.offsetY) : base.offsetY,
    invertX: override.invertX !== undefined ? Boolean(override.invertX) : base.invertX,
    invertY: override.invertY !== undefined ? Boolean(override.invertY) : base.invertY,
  };
}

function mergeGyro(base: GyroCalibration, override?: Partial<GyroCalibration>): GyroCalibration {
  if (!override) return cloneGyroCalibration(base);
  return {
    deadzone: override.deadzone !== undefined ? Math.max(0, finiteOr(override.deadzone, base.deadzone)) : base.deadzone,
    offsetX: override.offsetX !== undefined ? finiteOr(override.offsetX, base.offsetX) : base.offsetX,
    offsetY: override.offsetY !== undefined ? finiteOr(override.offsetY, base.offsetY) : base.offsetY,
    offsetZ: override.offsetZ !== undefined ? finiteOr(override.offsetZ, base.offsetZ) : base.offsetZ,
  };
}

function mergeProfile(
  base: SwitchCalibrationProfile,
  override?: SwitchCalibrationProfileOverride,
): SwitchCalibrationProfile {
  const baseGyro = base.gyro ?? DEFAULT_GYRO_CALIBRATION;
  if (!override) {
    return {
      leftStick: cloneStickCalibration(base.leftStick),
      rightStick: cloneStickCalibration(base.rightStick),
      gyro: cloneGyroCalibration(baseGyro),
    };
  }
  return {
    leftStick: mergeStick(base.leftStick, override.leftStick),
    rightStick: mergeStick(base.rightStick, override.rightStick),
    gyro: mergeGyro(baseGyro, override.gyro),
  };
}

/**
 * Parses and validates a project calibration config from a JSON string or plain object.
 * Missing or invalid fields fall back safely to defaults.
 */
export function parseCalibrationConfig(input: string | Record<string, unknown>): SwitchCalibrationConfig {
  const raw = typeof input === 'string' ? JSON.parse(input) : input;
  const config = createDefaultCalibrationConfig();
  if (!raw || typeof raw !== 'object') return config;

  const obj = raw as Record<string, unknown>;
  const defaultOverride = sanitizeProfileOverride(obj.defaultProfile);
  if (defaultOverride) {
    config.defaultProfile = mergeProfile(config.defaultProfile, defaultOverride);
  }

  if (obj.byKind && typeof obj.byKind === 'object') {
    const rawKinds = obj.byKind as Record<string, unknown>;
    const validKinds: SwitchDeviceKind[] = ['joycon-l', 'joycon-r', 'pro'];
    for (const kind of validKinds) {
      const parsed = sanitizeProfileOverride(rawKinds[kind]);
      if (parsed && config.byKind) {
        config.byKind[kind] = parsed;
      }
    }
  }

  if (obj.bySlot && typeof obj.bySlot === 'object') {
    const rawSlots = obj.bySlot as Record<string, unknown>;
    for (const key of Object.keys(rawSlots)) {
      const parsed = sanitizeProfileOverride(rawSlots[key]);
      if (parsed && config.bySlot) {
        config.bySlot[key] = parsed;
      }
    }
  }

  if (obj.byDeviceId && typeof obj.byDeviceId === 'object') {
    const rawDevices = obj.byDeviceId as Record<string, unknown>;
    for (const key of Object.keys(rawDevices)) {
      const parsed = sanitizeProfileOverride(rawDevices[key]);
      if (parsed && config.byDeviceId) {
        config.byDeviceId[key] = parsed;
      }
    }
  }

  return config;
}

/** Serializes a calibration config to formatted JSON suitable for versioned project files. */
export function serializeCalibrationConfig(config: SwitchCalibrationConfig): string {
  return JSON.stringify(config, null, 2);
}

/**
 * Resolves the effective calibration profile for a device/slot.
 * Precedence: defaultProfile < byKind < bySlot < byDeviceId.
 */
export function resolveCalibrationProfile(
  config: SwitchCalibrationConfig,
  lookup: CalibrationLookup = {},
): SwitchCalibrationProfile {
  let profile = mergeProfile(config.defaultProfile);
  if (lookup.deviceKind && config.byKind?.[lookup.deviceKind]) {
    profile = mergeProfile(profile, config.byKind[lookup.deviceKind]);
  }
  if (lookup.slotIndex !== undefined && config.bySlot?.[String(lookup.slotIndex)]) {
    profile = mergeProfile(profile, config.bySlot[String(lookup.slotIndex)]);
  }
  if (lookup.deviceId && config.byDeviceId?.[lookup.deviceId]) {
    profile = mergeProfile(profile, config.byDeviceId[lookup.deviceId]);
  }
  return profile;
}

/**
 * Applies drift offsets, axis inversion, and rescaled radial deadzone to a stick,
 * writing the result into `out` without allocating.
 */
export function applyStickCalibration(
  rawX: number,
  rawY: number,
  calibration: StickCalibration,
  out: StickAxes,
): void {
  let x = rawX - calibration.offsetX;
  let y = rawY - calibration.offsetY;

  if (calibration.invertX) x = -x;
  if (calibration.invertY) y = -y;

  const deadzone = clampDeadzone(calibration.deadzone);
  const magnitude = Math.hypot(x, y);

  if (magnitude <= deadzone || magnitude === 0) {
    out.x = 0;
    out.y = 0;
    return;
  }

  const rescaled = deadzone > 0
    ? Math.min(1, (magnitude - deadzone) / (1 - deadzone))
    : Math.min(1, magnitude);

  const scale = rescaled / magnitude;
  out.x = clampAxis(x * scale);
  out.y = clampAxis(y * scale);
}

/**
 * Applies gyroscope resting bias offsets and per-axis noise deadzone (deg/s),
 * writing the result into `out` without allocating.
 */
export function applyGyroCalibration(
  rawX: number,
  rawY: number,
  rawZ: number,
  calibration: GyroCalibration | undefined,
  out: Vec3Like,
): void {
  const cal = calibration ?? DEFAULT_GYRO_CALIBRATION;
  const dz = Math.max(0, cal.deadzone);
  const gx = rawX - cal.offsetX;
  const gy = rawY - cal.offsetY;
  const gz = rawZ - cal.offsetZ;

  out.x = Math.abs(gx) <= dz ? 0 : gx;
  out.y = Math.abs(gy) <= dz ? 0 : gy;
  out.z = Math.abs(gz) <= dz ? 0 : gz;
}
