import { SavedNames } from '../../core/saved-names';
import { AnimationClip } from '../animation-clip';
import { AnimationKey, AnimationTrack, TrackValue } from './animation-track';
import { TrackSampler } from './track-sampler';

/** What a `.anim` file says. */
export interface AnimationClipData {
  name: string;
  /** Seconds. */
  duration: number;
  /** Frames a second the editor's ruler has; the clip plays smoothly whatever it is. */
  fps: number;
  loop: boolean;
  tracks: AnimationTrack[];
}

/**
 * Animation files (`.anim`), made in the editor:
 * `{ "format": "omega.anim", "version": 1, "data": AnimationClipData }`.
 */
export class AnimationClipFile {
  static readonly FORMAT = 'omega.anim';
  static readonly VERSION = 1;

  /** A clip with nothing in it. */
  static empty(name: string): AnimationClipData {
    return { name, duration: 1, fps: 60, loop: false, tracks: [] };
  }

  /**
   * Reads a file's text.
   * @throws When it is not an animation file, or is newer than the engine.
   */
  static read(text: string): AnimationClipData {
    const file = JSON.parse(text);
    if (file?.format !== AnimationClipFile.FORMAT) throw new Error('Not an animation file.');
    if (file.version > AnimationClipFile.VERSION) throw new Error(`Animation file version ${file.version} is newer than this engine (${AnimationClipFile.VERSION}).`);
    return AnimationClipFile.normalize(file.data);
  }

  /** A file's text. */
  static write(data: AnimationClipData): string {
    return JSON.stringify({ format: AnimationClipFile.FORMAT, version: AnimationClipFile.VERSION, data }, null, 2);
  }

  /** The clip an Animator plays. */
  static toClip(data: AnimationClipData): AnimationClip {
    return new AnimationClip(data.name, [], data.duration, data.tracks, data.loop);
  }

  /** Data with what is missing filled in, the keys in order and what cannot be read left out. */
  static normalize(data: any): AnimationClipData {
    const base = AnimationClipFile.empty(typeof data?.name === 'string' ? data.name : '');
    const positive = (v: unknown, otherwise: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : otherwise);
    const tracks = (Array.isArray(data?.tracks) ? data.tracks : []).map(AnimationClipFile.track).filter((t: AnimationTrack | null): t is AnimationTrack => !!t);
    return { ...base, duration: positive(data?.duration, base.duration), fps: positive(data?.fps, base.fps), loop: data?.loop === true, tracks };
  }

  private static track(track: any): AnimationTrack | null {
    if (typeof track?.component !== 'string' || typeof track.property !== 'string' || !track.property) return null;
    const keys: AnimationKey[] = (Array.isArray(track.keys) ? track.keys : [])
      .filter((k: any) => Number.isFinite(k?.time) && k.time >= 0 && AnimationClipFile.isValue(k.value))
      .map((k: any) => ({ time: k.time, value: k.value, ease: TrackSampler.eases.includes(k.ease) ? k.ease : 'linear' }))
      .sort((a: AnimationKey, b: AnimationKey) => a.time - b.time);
    const { component } = track, property = SavedNames.current(track.property);
    return { path: Array.isArray(track.path) ? track.path.map(String) : [], component, property, ...(track.turn === 'shortest' ? { turn: 'shortest' as const } : {}), keys };
  }

  private static isValue(value: unknown): value is TrackValue {
    if (Array.isArray(value)) return value.length > 0 && value.every(Number.isFinite);
    return typeof value === 'boolean' || typeof value === 'string' || Number.isFinite(value);
  }
}
