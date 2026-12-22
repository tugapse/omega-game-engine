import { AudioBus, AudioEngine } from './audio-engine';
import { ClipLibrary } from './clip-library';
import type { LooseSoundOptions } from './emission';
import type { SceneAudio } from './scene-audio';
import type { AudioVoice } from './voice';

/** What counts as the player touching the game. */
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const;

/** Seconds without any scene before the audio hardware is let go. */
const IDLE = 3;

/**
 * The game's sound, for scripts:
 *
 * ```ts
 * Sound.playAt('asset://...', this.transform.worldPosition, { volume: 0.8 });
 * Sound.play('asset://...', { bus: 'music', loop: true });
 * Sound.setVolume('music', 0.4);
 * ```
 *
 * Browsers only allow sound after a click, tap or key. Until then
 * `Sound.unlocked` is false: sounds that repeat wait for it, and the ones that
 * play once are dropped.
 */
export class Sound {
  /** The decoded audio files. */
  static readonly clips = new ClipLibrary();

  private static output: AudioEngine | null = null;
  private static touched = false;
  private static listening = false;
  private static readonly unlockListeners = new Set<() => void>();
  private static readonly holds = new Set<string>();
  private static readonly volumes: Record<AudioBus | 'master', number> = { master: 1, music: 1, sfx: 1, synth: 1 };
  private static mute = false;
  private static current: SceneAudio | null = null;
  private static idle: ReturnType<typeof setTimeout> | null = null;

  // --- for scripts ---

  /**
   * Plays a file once where `position` is (or repeatedly, with `loop`), without an emitter.
   * @param uri The URI of the audio asset.
   * @param position The world position where the sound should originate.
   * @param options Options for the sound playback.
   * @returns An AudioVoice instance if playback starts, or null if nothing can play.
   */
  static playAt(uri: string, position: ArrayLike<number>, options: LooseSoundOptions = {}): AudioVoice | null {
    return Sound.current?.playLoose(uri, position, options) ?? null;
  }

  /**
   * Plays a file the same for every place: music, the interface.
   * @param uri The URI of the audio asset.
   * @param options Options for the sound playback.
   * @returns An AudioVoice instance if playback starts, or null if nothing can play.
   */
  static play(uri: string, options: LooseSoundOptions = {}): AudioVoice | null {
    return Sound.current?.playLoose(uri, [0, 0, 0], { spatial: 0, ...options }) ?? null;
  }

  /**
   * Reads a file ahead, so that its first `play` does not wait for it.
   * @param uri The URI of the audio asset to preload.
   * @returns A promise that resolves to true if the asset was successfully loaded, false otherwise.
   */
  static async preload(uri: string): Promise<boolean> {
    return !!(await Sound.clips.get(uri));
  }

  /**
   * Sets the volume of a category, or of everything ('master'), from 0 to 1 (categories up to 2).
   * @param bus The audio bus to adjust ('master', 'music', 'sfx', or 'synth').
   * @param volume The desired volume level between 0 and 1.
   */
  static setVolume(bus: AudioBus | 'master', volume: number): void {
    Sound.volumes[bus] = Math.min(bus === 'master' ? 1 : 2, Math.max(0, volume));
    Sound.applyVolumes();
  }

  /**
   * Gets the current volume level for a specified audio bus.
   * @param bus The audio bus to query.
   * @returns The volume level (0 to 1).
   */
  static getVolume(bus: AudioBus | 'master'): number {
    return Sound.volumes[bus];
  }

  /**
   * Silences the game without touching the volumes.
   * @returns True if the sound is currently muted.
   */
  static get muted(): boolean {
    return Sound.mute;
  }
  /**
   * Sets the mute state of the game.
   * @param muted Whether the game audio should be muted.
   */
  static set muted(muted: boolean) {
    Sound.mute = muted;
    Sound.applyVolumes();
  }

  /**
   * The browser lets the game be heard (the player has clicked or pressed a key).
   * Checks navigator.userActivation if available.
   * @returns True if the audio context is unlocked by user interaction.
   */
  static get unlocked(): boolean {
    if (!Sound.touched && typeof navigator !== 'undefined') Sound.touched = !!navigator.userActivation?.hasBeenActive;
    return Sound.touched;
  }

  /**
   * Calls `listener` once sound is allowed; right away when it already is.
   * @param listener The function to execute when the audio context is unlocked.
   * @returns A function that, when called, removes the listener.
   */
  static onUnlocked(listener: () => void): () => void {
    if (Sound.unlocked) {
      listener();
      return () => undefined;
    }
    Sound.unlockListeners.add(listener);
    Sound.listen();
    return () => Sound.unlockListeners.delete(listener);
  }

  /**
   * Allows sound. Called by itself on the first click, tap or key; call it only from one of those.
   * This triggers the audio engine to start running if it was suspended.
   */
  static unlock(): void {
    Sound.touched = true;
    Sound.drive();
    const waiting = [...Sound.unlockListeners];
    Sound.unlockListeners.clear();
    for (const listener of waiting) listener();
  }

  // --- for what runs the game ---

  /**
   * The audio graph; null until sound is allowed, or where there is none.
   * Initializes the AudioEngine if unlocked and the AudioContext is available.
   * @returns The initialized AudioEngine instance, or null.
   */
  static get engine(): AudioEngine | null {
    if (!Sound.output && Sound.unlocked && typeof AudioContext !== 'undefined') {
      // Only tames peaks: distances have to stay audible as distances.
      Sound.output = new AudioEngine({ masterVolume: 1, compressor: { threshold: -6, knee: 6, ratio: 12 } });
      Sound.applyVolumes();
      Sound.drive();
    }
    return Sound.output;
  }

  /**
   * Stops time for every sound until `release` with the same reason: each goes
   * on from the same point.
   * @param reason A unique identifier for the hold state.
   */
  static hold(reason: string): void {
    Sound.holds.add(reason);
    Sound.drive();
  }

  /**
   * Takes a `hold` back, allowing time to resume for sounds associated with that reason.
   * @param reason The unique identifier of the hold state to release.
   */
  static release(reason: string): void {
    if (Sound.holds.delete(reason)) Sound.drive();
  }

  /**
   * @internal The scene `play` and `playAt` sound in.
   * @returns The currently active SceneAudio instance, or null.
   */
  static get scene(): SceneAudio | null {
    return Sound.current;
  }

  /**
   * The scene that is heard from now on; null when the game ends.
   * Manages the idle timeout and sound context state based on the provided scene.
   * @param scene The new SceneAudio instance, or null to signify the end of the game.
   */
  static setScene(scene: SceneAudio | null): void {
    if (Sound.current === scene) return;
    Sound.current = scene;
    Sound.holds.delete('scene');
    if (Sound.idle !== null) clearTimeout(Sound.idle);
    Sound.idle = null;
    if (scene) Sound.listen();
    else {
      Sound.idle = setTimeout(() => {
        Sound.idle = null;
        Sound.hold('idle');
      }, IDLE * 1000);
    }
    Sound.holds.delete('idle');
    Sound.drive();
  }

  /**
   * Applies the current volume settings to the audio engine.
   * This is called whenever mute state or bus volumes change.
   */
  private static applyVolumes(): void {
    const engine = Sound.output;
    if (!engine) return;
    engine.setMasterVolume(Sound.mute ? 0 : Sound.volumes.master);
    for (const bus of ['music', 'sfx', 'synth'] as const) engine.setBusVolume(bus, Sound.volumes[bus]);
  }

  /**
   * Makes the context run or stand still, as it should now, based on current holds and scene state.
   * @private
   */
  private static drive(): void {
    const still = Sound.holds.size > 0;
    const ctx = (still || !Sound.current ? Sound.output : Sound.engine)?.getContext();
    // Asked of the context itself, which keeps the order of calls that come close together.
    // It refuses when the browser does (not allowed yet): the next gesture tries again.
    void (still ? ctx?.suspend() : ctx?.resume())?.catch(() => undefined);
  }

  /**
   * Waits for the player to touch the game, until the context really runs.
   * Attaches global event listeners for gestures.
   * @private
   */
  private static listen(): void {
    if (Sound.listening || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    Sound.listening = true;
    const touch = (): void => {
      Sound.unlock();
      const ctx = Sound.output?.getContext();
      if (!ctx || (ctx.state !== 'running' && !Sound.holds.size)) return;
      for (const type of GESTURES) window.removeEventListener(type, touch, true);
      Sound.listening = false;
    };
    for (const type of GESTURES) window.addEventListener(type, touch, true);
  }
}