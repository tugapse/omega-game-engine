// The sky's light from the sun's height: worked out on the CPU into two small
// pictures of half the sky (the other half is the same), again only when the
// sun or the air changes. The shader (glsl/sky/atmosphere.glsl) reads them.
import { Smooth } from '../core/smooth';
import { Air, AirPath, Rgb, Scattered } from './air';

/** Columns go from the sun's side to the other, rows from straight down to straight up, closer together at the horizon. */
export const AIR_WIDTH = 32, AIR_HEIGHT = 64;

/** The sun has to move this much (sine of its height) for the pictures to be made again. */
const SUN_STEP = 0.0005;

/** The strength sunlight has outside the air, for a noon sky about as bright as the sky's plain colours. */
const SUNLIGHT = 9;
/** How much brighter the twilight is drawn than it is, as eyes get used to it. */
const TWILIGHT = 5;

/** Where the clouds' light is worked out (km): near their tops. */
const CLOUD_HEIGHT = 4;

/** What an atmosphere is made from. */
export interface AtmosphereOptions {
  /** Turbidity of the atmosphere. */
  turbidity: number;
  /** Density of the atmosphere. */
  density: number;
  /** Height of the place over the sea (m). */
  altitude: number;
  /** The color of the ground. */
  ground: Rgb;
}

/** The sky of one place, for the sun where it was last. */
export class Atmosphere {
  /** The light of the air and then that of the haze: AIR_WIDTH × AIR_HEIGHT texels (r g b a) each. */
  readonly texels = new Float32Array(AIR_WIDTH * AIR_HEIGHT * 4 * 2);
  /** Goes up every time the texels change. */
  version = 0;

  private air: Air | null = null;
  private paths: AirPath[] = [];
  private madeFor = '';
  private sunUp = NaN;
  private readonly around: Rgb = [0, 0, 0];
  private altitude = 0;

  /**
   * Brings it up to date.
   * @param sunUp The sine of the sun's height.
   * @param options Configuration options for the atmosphere.
   */
  update(sunUp: number, options: AtmosphereOptions): void {
    const { turbidity, density, altitude, ground } = options, key = [turbidity, density].join();
    const same = this.air && this.madeFor === `${key},${altitude},${ground.join()}`;
    if (same && Math.abs(sunUp - this.sunUp) < SUN_STEP) return;
    if (!this.air || !this.madeFor.startsWith(`${key},`)) this.air = new Air({ turbidity, density });
    this.madeFor = `${key},${altitude},${ground.join()}`;
    if (!same) {
      this.altitude = altitude / 1000;
      this.paths = Array.from({ length: AIR_HEIGHT }, (_, row) => this.air!.path(this.altitude, Math.sin(Atmosphere.heightOf(row))));
    }
    this.sunUp = sunUp;
    this.fill(this.air, ground);
    this.version++;
  }

  /** The mean colour of the sky just over the horizon, without the glow around the sun. */
  get horizon(): Rgb {
    return this.around;
  }

  /**
   * Calculates the sun's light on the ground.
   * @param sunUp The sine of the sun's height.
   * @returns An object containing the color and strength of the sunlight.
   */
  sunlight(sunUp: number): { color: Rgb; strength: number } {
    if (!this.air) return { color: [1, 1, 1], strength: 1 };
    const height = Math.max(this.altitude, 0.05), now = this.air.sunlight(height, Math.max(sunUp, 0.002)), most = Math.max(...now, 1e-6);
    const overhead = Math.max(...this.air.sunlight(height, 1));
    return { color: [now[0] / most, now[1] / most, now[2] / most], strength: (most / overhead) * Smooth.step(-0.03, 0.04, sunUp) };
  }

  /**
   * Calculates the sunlight that gets to the clouds, next to a sun overhead.
   * @param sunUp The sine of the sun's height.
   * @returns The color of the cloud light.
   */
  cloudLight(sunUp: number): Rgb {
    if (!this.air) return [1, 1, 1];
    const light = this.air.sunlight(CLOUD_HEIGHT, sunUp), overhead = Math.max(...this.air.sunlight(CLOUD_HEIGHT, 1)), k = Atmosphere.adapted(sunUp) / overhead;
    return [light[0] * k, light[1] * k, light[2] * k];
  }

  /**
   * How much brighter the light of a low sun is drawn.
   * @param sunUp The sine of the sun's height.
   * @returns A scaling factor based on the sun's height.
   */
  private static adapted(sunUp: number): number {
    return 1 + (TWILIGHT - 1) * Smooth.step(0.12, -0.12, sunUp);
  }

  /**
   * Fills the atmosphere texture data based on current atmospheric conditions.
   * @param air The Air instance containing atmospheric properties.
   * @param ground The color of the ground.
   */
  private fill(air: Air, ground: Rgb): void {
    const { texels } = this, sunUp = Math.min(Math.max(this.sunUp, -1), 1), sunAcross = Math.sqrt(1 - sunUp * sunUp);
    const strength = SUNLIGHT * Atmosphere.adapted(sunUp);
    const seen: Scattered = { air: [0, 0, 0], haze: [0, 0, 0] }, spread: Rgb = [0, 0, 0], haze = AIR_WIDTH * AIR_HEIGHT * 4;
    air.prepare(sunUp, ground);
    this.around.fill(0);
    for (let y = 0; y < AIR_HEIGHT; y++) {
      const up = Math.sin(Atmosphere.heightOf(y)), across = Math.sqrt(1 - up * up), path = this.paths[y];
      air.spread(path, sunUp, ground, spread);
      for (let x = 0; x < AIR_WIDTH; x++) {
        const facing = up * sunUp + across * sunAcross * Math.cos((x / (AIR_WIDTH - 1)) * Math.PI), at = (y * AIR_WIDTH + x) * 4;
        air.look(path, sunUp, facing, seen);
        for (let c = 0; c < 3; c++) {
          texels[at + c] = (seen.air[c] + spread[c]) * strength;
          texels[haze + at + c] = seen.haze[c] * strength;
          if (y === AIR_HEIGHT / 2 + 3) this.around[c] += (texels[at + c] + texels[haze + at + c] * Math.min(Air.hazePhase(facing), 0.15)) / AIR_WIDTH;
        }
      }
    }
  }

  /**
   * The height in the sky (radians) of a row of the pictures.
   * @param row The row index.
   * @returns The calculated height in radians.
   */
  static heightOf(row: number): number {
    const v = ((row + 0.5) / AIR_HEIGHT) * 2 - 1;
    return Math.sign(v) * v * v * (Math.PI / 2);
  }
}