/** Bytes a splat texel has in a chunk's plant mask: trees, grass, stones, then rocks. */
export const PLANT_CHANNELS = 4;

/** Channels the plant mask had before stones and rocks (6.8 and older saves). */
export const OLD_PLANT_CHANNELS = 2;

/** A plant mask byte that leaves the layers to say. */
export const PLANTS_NEUTRAL = 128;

/** The plant mask's channels. */
export type PlantChannel = 'trees' | 'grass' | 'stones' | 'rocks';

export const PLANT_CHANNEL_NAMES: readonly PlantChannel[] = ['trees', 'grass', 'stones', 'rocks'];

/**
 * The painted masks of the plants.
 * Manages calculations related to plant channel data within terrain chunks.
 */
export class PlantChannels {
  /**
   * Gets the index of a plant channel.
   * @param c The plant channel to get the index for.
   * @returns The zero-based index of the specified plant channel.
   */
  static index(c: PlantChannel): number {
    return Math.max(0, PLANT_CHANNEL_NAMES.indexOf(c));
  }

  /**
   * Calculates the resulting plant growth factor based on layer fit and hand-painted value.
   * @param fit The automatic layer fit (0 to 1).
   * @param paint The hand-painted value (-1 to 1).
   * @returns The combined growth factor.
   */
  static fit(fit: number, paint: number): number {
    return paint < 0 ? fit * (1 + paint) : fit + (1 - fit) * paint;
  }
}