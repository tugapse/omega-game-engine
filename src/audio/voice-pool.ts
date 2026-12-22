/** A voice that wants to be heard, and how loud it would be. */
/**
 * @template V The type of the voice being claimed.
 * @description Represents a claim for a voice, including its associated voice object,
 * its loudness level, and whether it is currently active.
 */
export interface VoiceClaim<V> {
  voice: V;
  loudness: number;
  /** It is being heard now. */
  live: boolean;
}

/** Below this a sound is taken as silence (-66 dB). */
const SILENCE = 0.0005;

/** A voice being heard gives its place only to one clearly louder, so that two do not swap every frame. */
const KEEP = 1.25;

/**
 * @class VoicePool
 * @description Manages the selection of which voices should be heard when the number of
 * competing voices exceeds a specified limit.
 */
export class VoicePool {
  /**
   * Decides which sounds are heard when there are too many.
   *
   * Filters claims to only include those louder than SILENCE. If the number of
   * audible claims exceeds the limit, it ranks them based on loudness (adjusted
   * by KEEP if the voice is currently live) and returns the voices of the top 'limit' claims.
   *
   * @template V The type of the voice.
   * @param {VoiceClaim<V>[]} claims An array of all voice claims.
   * @param {number} limit The maximum number of voices allowed to be heard.
   * @returns {Set<V>} A Set containing the voices that were selected to be heard.
   */
  static choose<V>(claims: VoiceClaim<V>[], limit: number): Set<V> {
    const heard = claims.filter((c) => c.loudness > SILENCE);
    if (heard.length > limit) {
      const rank = (c: VoiceClaim<V>) => c.loudness * (c.live ? KEEP : 1);
      heard.sort((a, b) => rank(b) - rank(a));
      heard.length = Math.max(0, limit);
    }
    return new Set(heard.map((c) => c.voice));
  }
}