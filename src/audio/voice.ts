import { SmoothParam } from './audio-param';
import type { EmissionSettings, PlayOptions } from './emission';

/** What a voice plays: samples (perhaps still loading), or a node a script made. */
export type VoiceSource = { clip: Promise<AudioBuffer | null> | AudioBuffer } | { node: AudioNode };

/** Seconds that hide the click of starting or cutting a sound half way. */
const EDGE = 0.02;

/**
 * One playback of a sound. It keeps its place in time by itself, so it can go
 * on silently without audio nodes (too far away, or too many at once) and be
 * heard again at the right point.
 * @class
 */
export class AudioVoice {
  /** Multiplies the emitter's volume; may change while it plays. */
  volume: number;
  /** Multiplies the emitter's pitch; may change while it plays. */
  pitch: number;
  /** Called when the sound reaches its end (not when it is stopped). */
  onEnded: (() => void) | null;

  private buffer: AudioBuffer | null = null;
  private readonly node: AudioNode | null = null;
  private readonly loopOption: boolean | undefined;
  private offset = 0;
  /** It has been in a frame with its samples there: time counts from then on. */
  private begun = false;
  private ended = false;
  /** The context time a fade out ends, once stopping. */
  private stopAt: number | null = null;
  private live: { source: AudioBufferSourceNode | null; gain: GainNode; level: SmoothParam; rate: SmoothParam | null; ctx: BaseAudioContext } | null = null;

  /**
   * @internal Use an emitter's `play`, or `Sound`.
   * @param settings The emission settings for this voice.
   * @param source The source of the audio (buffer or AudioNode).
   * @param options Playback options, such as volume, pitch, or loop state.
   */
  constructor(readonly settings: EmissionSettings, source: VoiceSource, options: PlayOptions = {}) {
    this.volume = options.volume ?? 1;
    this.pitch = options.pitch ?? 1;
    this.loopOption = options.loop;
    this.onEnded = options.onEnded ?? null;
    if ('node' in source) this.node = source.node;
    else if (source.clip instanceof Promise) {
      void source.clip.then((buffer) => {
        if (buffer) this.buffer = buffer;
        else this._end();
      });
    } else this.buffer = source.clip;
  }

  /**
   * Still playing or about to (loading), and not asked to stop.
   * @returns {boolean} True if the voice is currently active.
   */
  get isPlaying(): boolean {
    return !this.ended && this.stopAt === null;
  }

  /**
   * Determines if the sound should loop.
   * @returns {boolean} True if the sound is configured to loop.
   */
  get loop(): boolean {
    return this.loopOption ?? this.settings.loop;
  }

  /**
   * Seconds into the sound.
   * @returns {number} The current playback offset in seconds.
   */
  get time(): number {
    return this.offset;
  }

  /**
   * Length of the sound in seconds; 0 while it loads, infinite for a script's node.
   * @returns {number} The duration of the sound in seconds.
   */
  get duration(): number {
    return this.node ? Infinity : (this.buffer?.duration ?? 0);
  }

  /**
   * Stops the sound.
   * @param fade Seconds of fade out.
   */
  stop(fade = 0): void {
    if (this.ended || this.stopAt !== null) return;
    if (!this.live) return this._end();
    const { gain, ctx } = this.live;
    const now = ctx.currentTime;
    this.stopAt = now + Math.max(EDGE, fade);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, this.stopAt);
  }

  // --- driven by SceneAudio ---

  /** @internal */
  get _ended(): boolean {
    return this.ended;
  }
  /** @internal There is something to hear. */
  get _ready(): boolean {
    return !this.ended && (!!this.node || !!this.buffer);
  }
  /** @internal It has audio nodes now. */
  get _live(): boolean {
    return !!this.live;
  }

  /**
   * @internal Moves on by `dt` seconds of context time.
   * @param dt The time delta in seconds.
   * @param now The current audio context time.
   */
  _advance(dt: number, now: number): void {
    if (this.ended) return;
    if (this.stopAt !== null && now >= this.stopAt) return this._end();
    if (!this.buffer) return;
    // Asked for (or loaded) since the last frame: that frame's time is not its own.
    if (!this.begun) {
      this.begun = true;
      return;
    }
    this.offset += dt * this.rate;
    if (this.offset < this.buffer.duration) return;
    if (this.loop) this.offset %= this.buffer.duration || 1;
    else {
      const done = this.stopAt === null ? this.onEnded : null;
      this._end(true);
      done?.();
    }
  }

  /**
   * @internal Gets audio nodes, starting at its place in time.
   * @param ctx The base audio context.
   * @param output The destination audio node.
   */
  _wake(ctx: BaseAudioContext, output: AudioNode): void {
    if (this.live || !this._ready) return;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    // From its beginning a sound starts whole; half way it would click.
    const level = new SmoothParam(gain.gain, ctx, this.offset > 0 || this.node ? 0 : undefined);
    level.set(Math.max(0, this.volume));
    gain.connect(output);
    let source: AudioBufferSourceNode | null = null;
    let rate: SmoothParam | null = null;
    if (this.node) this.node.connect(gain);
    else {
      source = ctx.createBufferSource();
      source.buffer = this.buffer;
      source.loop = this.loop;
      rate = new SmoothParam(source.playbackRate, ctx);
      rate.set(this.rate);
      source.connect(gain);
      source.start(now, this.offset);
    }
    this.live = { source, gain, level, rate, ctx };
  }

  /**
   * @internal Passes on what changed.
   */
  _apply(): void {
    if (!this.live || this.stopAt !== null) return;
    this.live.level.set(Math.max(0, this.volume));
    this.live.rate?.set(this.rate);
    if (this.live.source) this.live.source.loop = this.loop;
  }

  /**
   * @internal Gives its audio nodes back and goes on silently.
   */
  _sleep(): void {
    this.release(false);
  }

  /**
   * @internal Ends now; with `playOut` the last samples already sent are still heard.
   * @param playOut If true, allows current samples to finish playing.
   */
  _end(playOut = false): void {
    this.ended = true;
    this.release(playOut);
  }

  private get rate(): number {
    return Math.min(8, Math.max(0.05, this.settings.pitch * this.pitch));
  }

  /**
   * @internal Releases audio resources.
   * @param playOut If true, prevents immediate fading out, allowing current samples to finish.
   */
  private release(playOut: boolean): void {
    if (!this.live) return;
    const { source, gain, ctx } = this.live;
    this.live = null;
    const now = ctx.currentTime;
    if (!source) {
      this.node!.disconnect(gain);
      gain.disconnect();
      return;
    }
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    if (playOut) return;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + EDGE);
    source.stop(now + EDGE);
  }
}