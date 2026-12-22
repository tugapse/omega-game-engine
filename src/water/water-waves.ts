// The water's waves, worked out on the CPU: the same sum as wavesAt() in
// src/shaders/glsl/water/waves.glsl, for scripts that float things on it.
// Change both together.

/** How many waves are added together. */
export const WAVE_COUNT = 4;

const GRAVITY = 9.81;

/** Each wave beside the longest: its length, its part of the height, and its turn from the wind (1 = the whole spread). */
const PARTS: readonly { length: number; height: number; turn: number }[] = [
  { length: 1, height: 0.45, turn: 0 },
  { length: 0.62, height: 0.28, turn: 0.65 },
  { length: 0.41, height: 0.17, turn: -0.8 },
  { length: 0.27, height: 0.1, turn: 1 },
];

/** What the waves are like. */
export interface WaveSettings {
  /** The highest crest over the level (m). */
  waveHeight: number;
  /** Length of the longest wave (m). */
  waveLength: number;
  /** Where they go: degrees from +x towards +z. */
  waveDirection: number;
  /** 1 for how fast waves of their length go. */
  waveSpeed: number;
  /** 0: round; 1: narrow crests and wide troughs. */
  choppiness: number;
}

/** The waves of a sheet of water at a moment. */
export class WaterWaves {
  /** Per wave, as the shader takes them: direction times 2π / length (x, z), height, turn. */
  readonly packed = new Float32Array(WAVE_COUNT * 4);
  /** The power that narrows the crests. */
  crest = 1;

  /** How far the others turn from the first, at most (radians). */
  static readonly SPREAD = 0.9;

  /**
   * The length (m) of the shortest of the waves.
   * @param waveLength The length of the longest wave.
   * @returns The calculated length of the shortest wave.
   */
  static shortest(waveLength: number): number {
    return Math.max(waveLength, 0.1) * PARTS[WAVE_COUNT - 1].length;
  }

  /**
   * Sets them for a moment.
   * @param settings What they are like.
   * @param time Seconds since they started.
   */
  set(settings: WaveSettings, time: number): void {
    const heading = (settings.waveDirection * Math.PI) / 180;
    this.crest = 1 + 2.5 * Math.min(Math.max(settings.choppiness, 0), 1);
    PARTS.forEach((part, i) => {
      const k = (2 * Math.PI) / (Math.max(settings.waveLength, 0.1) * part.length);
      const angle = heading + part.turn * WaterWaves.SPREAD;
      // Long waves go faster than short ones. The turn stays small: the shader's sin() keeps its precision.
      const turn = (Math.sqrt(GRAVITY * k) * settings.waveSpeed * time) % (2 * Math.PI);
      this.packed.set([Math.cos(angle) * k, Math.sin(angle) * k, settings.waveHeight * part.height, turn], i * 4);
    });
  }

  /**
   * The surface's height over its level.
   * @param x World x.
   * @param z World z.
   * @param cell Distance between the mesh's vertices (m): waves too short for them are not drawn (0 for all).
   * @returns The height of the water surface at the given coordinates.
   */
  heightAt(x: number, z: number, cell = 0): number {
    const w = this.packed;
    let height = 0;
    for (let i = 0; i < w.length; i += 4) {
      const kept = 1 - WaterWaves.smoothstep(0.2, 0.4, (cell * Math.hypot(w[i], w[i + 1])) / (2 * Math.PI));
      const s = Math.max(0.5 + 0.5 * Math.sin(w[i] * x + w[i + 1] * z - w[i + 3]), 1e-4);
      height += w[i + 2] * kept * (2 * Math.pow(s, this.crest) - 1);
    }
    return height;
  }

  /**
   * Calculates a smooth transition value between two points.
   * @param from The starting value.
   * @param to The ending value.
   * @param value The value to interpolate.
   * @returns The smoothed transition value between 0 and 1.
   */
  private static smoothstep(from: number, to: number, value: number): number {
    const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
    return t * t * (3 - 2 * t);
  }
}