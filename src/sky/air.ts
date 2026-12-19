// The air of a planet like the Earth: how much light goes through it and how
// much it scatters. Lengths are in kilometres. After Bruneton's and Hillaire's
// models of the atmosphere.

const GROUND = 6360, TOP = 6460, ALONG = Math.sqrt(TOP * TOP - GROUND * GROUND);

/** What scatters at sea level, for red, green and blue (1/km): the air itself, and the haze in it. */
const AIR = [5.802e-3, 13.558e-3, 33.1e-3], HAZE = 3.996e-3, HAZE_LOSS = 4.44e-3;
/** The ozone only takes light away, most of it 25 km up. */
const OZONE = [0.65e-3, 1.881e-3, 0.085e-3];

/** The table of the light that gets through: by height and by the angle to the zenith. */
const HEIGHTS = 24, ANGLES = 96, THROUGH_STEPS = 32;
/** The heights light scattered more than once is worked out for, and the directions it is gathered from. */
const LEVELS = 8, GATHERED = 24, GATHER_STEPS = 10;
const VIEW_STEPS = 20;
/** How soft the edge of the planet's shadow is (sine). */
const SHADOW_EDGE = 0.02;
/** What a path keeps of each step: its length and the eye's distance to the planet's middle, both over the step's own; that; the horizon's sine there; the nearest and farthest ways out of the air; the part of the table's next row; the level of `again`. */
const STEP_FLOATS = 8;

/** Light in red, green and blue. */
export type Rgb = [number, number, number];

/** What the air is like. */
export interface AirOptions {
  /** How much haze: 1 on a clear day, 10 on a dull one. */
  turbidity: number;
  /** How much air there is: 1 on the Earth. */
  density: number;
}

/** Light scattered towards the eye: by the air, and by the haze before its glow around the sun (`hazePhase`). */
export interface Scattered { air: Rgb; haze: Rgb }

/** A way through the air from the eye, cut in steps: what each scatters, all that is in between taken away. */
export interface AirPath {
  r: number;
  /** It ends on the ground. */
  hit: boolean;
  /** What is left of a light at its end. */
  left: Rgb;
  air: Float32Array;
  haze: Float32Array;
  steps: Float32Array;
  rows: Uint16Array;
}

/** One atmosphere. Sunlight has a strength of 1 outside it. */
export class Air {
  private readonly table = new Float32Array(HEIGHTS * ANGLES * 3);
  private readonly again = new Float32Array(LEVELS * 3);
  private readonly light: Rgb = [0, 0, 0];

  constructor(private readonly options: AirOptions) {
    this.fillTable();
  }

  /**
   * The part of the sunlight that gets to a height.
   * @param height Over the sea (km).
   * @param up The sine of the sun's height in the sky.
   */
  sunlight(height: number, up: number, out: Rgb = [0, 0, 0]): Rgb {
    const r = GROUND + Math.max(height, 0);
    // The planet's own shadow, with a soft edge.
    const horizon = -Math.sqrt(Math.max(1 - (GROUND / r) ** 2, 0));
    const seen = Math.min(Math.max((up - horizon) / SHADOW_EDGE + 0.5, 0), 1);
    this.through(r, Math.max(up, horizon), out);
    const soft = seen * seen * (3 - 2 * seen);
    for (let c = 0; c < 3; c++) out[c] *= soft;
    return out;
  }

  /** Works out the light scattered more than once, for a height of the sun. Call it before `spread`. */
  prepare(sunUp: number, ground: Rgb): void {
    const direct: Rgb = [0, 0, 0], passed: Rgb = [0, 0, 0];
    for (let level = 0; level < LEVELS; level++) {
      const r = GROUND + 0.05 + Air.heightOf(level);
      const once = [0, 0, 0], kept = [0, 0, 0];
      for (let i = 0; i < GATHERED; i++) {
        const up = 1 - (2 * (i + 0.5)) / GATHERED, hit = Air.toGround(r, up), far = hit > 0 ? hit : Air.toTop(r, up), step = far / GATHER_STEPS;
        passed.fill(1);
        for (let s = 0; s < GATHER_STEPS; s++) {
          const t = (s + 0.5) * step, at = Math.sqrt(r * r + t * t + 2 * r * up * t), h = at - GROUND;
          // Averaged around, the cosine between the way and the sun is the product of their sines.
          this.sunlight(h, (r * sunUp + t * up * sunUp) / at, direct);
          const air = this.airAt(h), haze = this.hazeAt(h), ozone = this.ozoneAt(h);
          for (let c = 0; c < 3; c++) {
            const scatters = AIR[c] * air + HAZE * haze, loss = AIR[c] * air + HAZE_LOSS * haze + OZONE[c] * ozone;
            const through = Math.exp(-loss * step), here = loss > 0 ? (passed[c] * scatters * (1 - through)) / loss : 0;
            once[c] += (here * direct[c]) / (4 * Math.PI);
            kept[c] += here;
            passed[c] *= through;
          }
        }
        if (hit > 0) {
          this.sunlight(0, sunUp, direct);
          for (let c = 0; c < 3; c++) once[c] += (passed[c] * direct[c] * ground[c] * Math.max(sunUp, 0)) / Math.PI;
        }
      }
      for (let c = 0; c < 3; c++) this.again[level * 3 + c] = once[c] / GATHERED / (1 - Math.min(kept[c] / GATHERED, 0.95));
    }
  }

  /**
   * What does not depend on the sun of the light that comes from a direction.
   * @param height Of the eye, over the sea (km).
   * @param up The sine of the direction's height.
   */
  path(height: number, up: number): AirPath {
    const r = GROUND + Math.max(height, 0.05), hit = Air.toGround(r, up), far = hit > 0 ? hit : Air.toTop(r, up), n = VIEW_STEPS;
    const path: AirPath = { r, hit: hit > 0, left: [1, 1, 1], air: new Float32Array(n * 3), haze: new Float32Array(n * 3), steps: new Float32Array(n * STEP_FLOATS), rows: new Uint16Array(n) };
    let from = 0;
    for (let s = 0; s < n; s++) {
      // Shorter steps near the eye, where the air is thickest.
      const to = far * ((s + 1) / n) ** 2, step = to - from, t = (from + to) / 2;
      from = to;
      const at = Math.sqrt(r * r + t * t + 2 * r * up * t), h = Math.max(at - GROUND, 0), air = this.airAt(h), haze = this.hazeAt(h), ozone = this.ozoneAt(h);
      const rho = Math.sqrt(Math.max(at * at - GROUND * GROUND, 0)), row = Math.min(rho / ALONG, 1) * (HEIGHTS - 1), row0 = Math.min(Math.floor(row), HEIGHTS - 2);
      path.rows[s] = row0;
      path.steps.set([t / at, r / at, at, -Math.sqrt(Math.max(1 - (GROUND / at) ** 2, 0)), Math.max(TOP - at, 0), rho + ALONG, row - row0, Math.min(Math.sqrt(h / (TOP - GROUND)), 1) * (LEVELS - 1)], s * STEP_FLOATS);
      for (let c = 0; c < 3; c++) {
        const loss = AIR[c] * air + HAZE_LOSS * haze + OZONE[c] * ozone, through = Math.exp(-loss * step);
        const length = loss > 1e-9 ? (path.left[c] * (1 - through)) / loss : path.left[c] * step;
        path.air[s * 3 + c] = length * AIR[c] * air;
        path.haze[s * 3 + c] = length * HAZE * haze;
        path.left[c] *= through;
      }
    }
    return path;
  }

  /** The part of a direction's light that is the same all around: scattered more than once, or from the ground. `prepare` comes before. */
  spread(path: AirPath, sunUp: number, ground: Rgb, out: Rgb): Rgb {
    const { again } = this;
    out.fill(0);
    for (let s = 0; s < VIEW_STEPS; s++) {
      const level = path.steps[s * STEP_FLOATS + 7], low = Math.min(Math.floor(level), LEVELS - 2), part = level - low;
      for (let c = 0; c < 3; c++)
        out[c] += (path.air[s * 3 + c] + path.haze[s * 3 + c]) * (again[low * 3 + c] * (1 - part) + again[low * 3 + 3 + c] * part);
    }
    if (path.hit) {
      this.sunlight(0, sunUp, this.light);
      for (let c = 0; c < 3; c++) out[c] += path.left[c] * ground[c] * ((this.light[c] * Math.max(sunUp, 0)) / Math.PI + again[c]);
    }
    return out;
  }

  /**
   * The light a direction gets straight from the sun, scattered once.
   * @param sunUp The sine of the sun's height.
   * @param facing The cosine of the angle between the direction and the sun.
   */
  look(path: AirPath, sunUp: number, facing: number, out: Scattered): Scattered {
    const { steps, rows, air, haze } = path, { table } = this, next = ANGLES * 3;
    const airPhase = (3 / (16 * Math.PI)) * (1 + facing * facing);
    let a0 = 0, a1 = 0, a2 = 0, h0 = 0, h1 = 0, h2 = 0;
    for (let s = 0; s < VIEW_STEPS; s++) {
      const o = s * STEP_FLOATS, horizon = steps[o + 3], to = steps[o + 1] * sunUp + steps[o] * facing;
      // As `sunlight`: the planet's shadow, and then the table.
      let seen = (to - horizon) / SHADOW_EDGE + 0.5;
      if (seen <= 0) continue;
      seen = seen >= 1 ? 1 : seen * seen * (3 - 2 * seen);
      const up = to > horizon ? to : horizon, at = steps[o + 2], nearest = steps[o + 4], farthest = steps[o + 5];
      const way = -at * up + Math.sqrt(Math.max(at * at * (up * up - 1) + TOP * TOP, 0));
      const x = Math.min(Math.max((way - nearest) / (farthest - nearest), 0), 1) * (ANGLES - 1), x0 = Math.min(x | 0, ANGLES - 2), u = x - x0, v = steps[o + 6];
      const i = (rows[s] * ANGLES + x0) * 3, p00 = (1 - u) * (1 - v) * seen, p10 = u * (1 - v) * seen, p01 = (1 - u) * v * seen, p11 = u * v * seen;
      const r = table[i] * p00 + table[i + 3] * p10 + table[i + next] * p01 + table[i + next + 3] * p11;
      const g = table[i + 1] * p00 + table[i + 4] * p10 + table[i + next + 1] * p01 + table[i + next + 4] * p11;
      const b = table[i + 2] * p00 + table[i + 5] * p10 + table[i + next + 2] * p01 + table[i + next + 5] * p11;
      const k = s * 3;
      a0 += air[k] * r; a1 += air[k + 1] * g; a2 += air[k + 2] * b;
      h0 += haze[k] * r; h1 += haze[k + 1] * g; h2 += haze[k + 2] * b;
    }
    out.air[0] = a0 * airPhase; out.air[1] = a1 * airPhase; out.air[2] = a2 * airPhase;
    out.haze[0] = h0; out.haze[1] = h1; out.haze[2] = h2;
    return out;
  }

  /** How the haze spreads light by the cosine of the angle to the sun, as `hazePhase` in glsl/sky/atmosphere.glsl. */
  static hazePhase(facing: number): number {
    const g = 0.8, k = ((3 / (8 * Math.PI)) * (1 - g * g)) / (2 + g * g);
    return (k * (1 + facing * facing)) / Math.pow(1 + g * g - 2 * g * facing, 1.5);
  }

  private airAt(h: number): number {
    return this.options.density * Math.exp(-h / 8);
  }

  private hazeAt(h: number): number {
    return this.options.turbidity * Math.exp(-h / 1.2);
  }

  private ozoneAt(h: number): number {
    return this.options.density * Math.max(0, 1 - Math.abs(h - 25) / 15);
  }

  private static heightOf(level: number): number {
    return (level / (LEVELS - 1)) ** 2 * (TOP - GROUND - 1);
  }

  /** How far the ground is, or -1 when the way does not meet it. */
  private static toGround(r: number, up: number): number {
    const inside = r * r * (up * up - 1) + GROUND * GROUND;
    return up < 0 && inside >= 0 ? -r * up - Math.sqrt(inside) : -1;
  }

  private static toTop(r: number, up: number): number {
    return Math.max(-r * up + Math.sqrt(Math.max(r * r * (up * up - 1) + TOP * TOP, 0)), 0);
  }

  /** The table, for a way out of the air that does not meet the ground. */
  private through(r: number, up: number, out: Rgb): void {
    const rho = Math.sqrt(Math.max(r * r - GROUND * GROUND, 0)), nearest = Math.max(TOP - r, 0), farthest = rho + ALONG;
    const x = Math.min(Math.max((Air.toTop(r, up) - nearest) / (farthest - nearest), 0), 1) * (ANGLES - 1), y = Math.min(rho / ALONG, 1) * (HEIGHTS - 1);
    const x0 = Math.min(Math.floor(x), ANGLES - 2), y0 = Math.min(Math.floor(y), HEIGHTS - 2), u = x - x0, v = y - y0;
    const at = (y0 * ANGLES + x0) * 3, { table } = this, next = ANGLES * 3;
    for (let c = 0; c < 3; c++)
      out[c] = (table[at + c] * (1 - u) + table[at + 3 + c] * u) * (1 - v) + (table[at + next + c] * (1 - u) + table[at + next + 3 + c] * u) * v;
  }

  private fillTable(): void {
    for (let y = 0; y < HEIGHTS; y++) {
      const rho = (y / (HEIGHTS - 1)) * ALONG, r = Math.sqrt(rho * rho + GROUND * GROUND), nearest = TOP - r, farthest = rho + ALONG;
      for (let x = 0; x < ANGLES; x++) {
        const far = nearest + (x / (ANGLES - 1)) * (farthest - nearest);
        const up = far > 0 ? Math.min(Math.max((ALONG * ALONG - rho * rho - far * far) / (2 * r * far), -1), 1) : 1;
        let air = 0, haze = 0, ozone = 0, from = 0;
        for (let s = 1; s <= THROUGH_STEPS; s++) {
          const to = far * (s / THROUGH_STEPS) ** 2, t = (from + to) / 2, h = Math.sqrt(r * r + t * t + 2 * r * up * t) - GROUND;
          air += this.airAt(h) * (to - from);
          haze += this.hazeAt(h) * (to - from);
          ozone += this.ozoneAt(h) * (to - from);
          from = to;
        }
        for (let c = 0; c < 3; c++) this.table[(y * ANGLES + x) * 3 + c] = Math.exp(-(AIR[c] * air + HAZE_LOSS * haze + OZONE[c] * ozone));
      }
    }
  }
}
