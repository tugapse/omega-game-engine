/** A voice that wants to be heard, and how loud it would be. */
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

/** The voices to be heard: the loudest ones, up to `limit`, and none that is silent. */
export function chooseVoices<V>(claims: VoiceClaim<V>[], limit: number): Set<V> {
  const heard = claims.filter((c) => c.loudness > SILENCE);
  if (heard.length > limit) {
    const rank = (c: VoiceClaim<V>) => c.loudness * (c.live ? KEEP : 1);
    heard.sort((a, b) => rank(b) - rank(a));
    heard.length = Math.max(0, limit);
  }
  return new Set(heard.map((c) => c.voice));
}
