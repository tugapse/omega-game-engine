/**
 * @fileoverview Pure Nintendo Switch HD Rumble encoder and output report 0x10 builder.
 * Encodes low-band and high-band frequencies (Hz) plus amplitude [0, 1] into the 4-byte
 * LRA actuator format used by Joy-Con and Pro Controller.
 */

/** Neutral 4-byte HD Rumble block that stops motor vibration. */
export const NEUTRAL_RUMBLE_MOTOR: Readonly<[number, number, number, number]> = Object.freeze([
  0x00, 0x01, 0x40, 0x40,
]);

/** Parameters describing a Nintendo Switch HD Rumble pulse or steady vibration. */
export interface SwitchRumbleParams {
  /** Low-band frequency in Hz (40.875 .. 626.286, default 160). */
  lowFreq?: number;
  /** High-band frequency in Hz (81.75 .. 1252.57, default 320). */
  highFreq?: number;
  /** Vibration intensity in [0, 1]. Zero stops vibration. */
  amplitude: number;
  /** Optional auto-stop duration in milliseconds (handled by SwitchControllerManager). */
  durationMs?: number;
  /** Which motor(s) to drive in dual/pro setups (default 'both'). */
  target?: 'both' | 'left' | 'right';
}

/** Ready-to-use HD Rumble presets for common gameplay feedback. */
export const SWITCH_RUMBLE_PRESETS: Readonly<Record<'off' | 'tap' | 'impact' | 'heavy' | 'buzz', Readonly<SwitchRumbleParams>>> = Object.freeze({
  off: Object.freeze({ lowFreq: 160, highFreq: 320, amplitude: 0 }),
  tap: Object.freeze({ lowFreq: 180, highFreq: 360, amplitude: 0.35, durationMs: 45 }),
  impact: Object.freeze({ lowFreq: 120, highFreq: 280, amplitude: 0.75, durationMs: 120 }),
  heavy: Object.freeze({ lowFreq: 80, highFreq: 180, amplitude: 1.0, durationMs: 220 }),
  buzz: Object.freeze({ lowFreq: 200, highFreq: 420, amplitude: 0.5, durationMs: 160 }),
});

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Encodes a single HD Rumble motor command into 4 bytes written at `out[offset..offset+3]`.
 * Based on the Nintendo Switch LRA logarithmic frequency and piecewise amplitude tables.
 */
export function encodeHdRumble(
  lowFreq: number,
  highFreq: number,
  amplitude: number,
  out: Uint8Array,
  offset = 0,
): void {
  const amp = clamp(amplitude, 0, 1);
  if (amp <= 0) {
    out[offset] = NEUTRAL_RUMBLE_MOTOR[0];
    out[offset + 1] = NEUTRAL_RUMBLE_MOTOR[1];
    out[offset + 2] = NEUTRAL_RUMBLE_MOTOR[2];
    out[offset + 3] = NEUTRAL_RUMBLE_MOTOR[3];
    return;
  }

  const lfHz = clamp(lowFreq, 40.875885, 626.286133);
  const hfHz = clamp(highFreq, 81.75177, 1252.572266);

  // Logarithmic frequency encoding
  const encodedHexHf = Math.round(Math.log2(hfHz / 10.0) * 32.0);
  const encodedHexLf = Math.round(Math.log2(lfHz / 10.0) * 32.0);

  const hf = Math.max(0, (encodedHexHf - 0x60) * 4);
  const lf = Math.max(0, Math.min(0x7f, encodedHexLf - 0x40));

  // Piecewise logarithmic amplitude encoding (0..100)
  let encodedAmp: number;
  if (amp > 0.23) {
    encodedAmp = Math.round(Math.log2(amp * 1000) * 16) - 0x48;
  } else if (amp > 0.117) {
    encodedAmp = Math.round(Math.log2(amp * 1000) * 32) - 0x60 - 0x5c;
  } else {
    encodedAmp = Math.round((Math.log2(amp * 1000) * 32 - 0x60) / (5 - amp * amp)) - 1;
  }
  encodedAmp = Math.max(0, Math.min(100, encodedAmp));

  const hfAmp = (encodedAmp * 2) & 0xff;
  const lfAmpLow = ((encodedAmp >> 1) + 0x40) & 0xff;
  const lfAmpParity = (encodedAmp & 1) !== 0 ? 0x80 : 0x00;

  out[offset] = hf & 0xff;
  out[offset + 1] = (((hf >> 8) & 0xff) + hfAmp) & 0xff;
  out[offset + 2] = (lf + lfAmpParity) & 0xff;
  out[offset + 3] = lfAmpLow;
}

/**
 * Builds the 9-byte payload for Nintendo Switch output report 0x10 (rumble-only).
 */
export function buildRumbleReport(
  packetCounter: number,
  left: SwitchRumbleParams | null,
  right: SwitchRumbleParams | null,
): Uint8Array<ArrayBuffer> {
  const payload = new Uint8Array(new ArrayBuffer(9));
  payload[0] = packetCounter & 0x0f;

  if (left && left.amplitude > 0) {
    encodeHdRumble(left.lowFreq ?? 160, left.highFreq ?? 320, left.amplitude, payload, 1);
  } else {
    encodeHdRumble(160, 320, 0, payload, 1);
  }

  if (right && right.amplitude > 0) {
    encodeHdRumble(right.lowFreq ?? 160, right.highFreq ?? 320, right.amplitude, payload, 5);
  } else {
    encodeHdRumble(160, 320, 0, payload, 5);
  }

  return payload;
}
