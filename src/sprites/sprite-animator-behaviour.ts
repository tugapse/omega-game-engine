import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { SpriteRendererBehaviour } from './sprite-renderer-behaviour';
import { SpriteClipPlayer } from './sprite-clip-player';

/** A named run of a sprite sheet's frames: a walk, a jump. */
export interface SpriteClip {
  name: string;
  /** Frame numbers of the sheet, in the order they are shown. */
  frames: number[];
  /** Frames a second. */
  fps: number;
  /** Starts again after the last frame; otherwise stays on it. */
  loop: boolean;
}

/**
 * Plays sprite clips on the sprite renderer of its entity by changing the
 * frame it shows. The first clip (or `defaultClip`) plays when the game starts.
 */
export class SpriteAnimatorBehaviour extends EntityBehaviour {
  static instanciate(): SpriteAnimatorBehaviour {
    return new SpriteAnimatorBehaviour();
  }
  protected override _className = 'SpriteAnimatorBehaviour';

  public clips: SpriteClip[] = [];
  /** The clip played at the start; empty plays the first one. */
  public defaultClip = '';
  /** How fast every clip plays: 1 is as made. */
  public speed = 1;

  private readonly player = new SpriteClipPlayer();

  constructor() {
    super();
    this._serializationIgnoreKeys.push('player', 'started');
  }

  /** The clip playing, or null. */
  get current(): SpriteClip | null {
    return this.player.clip;
  }

  /** Whether a clip that does not loop has shown its last frame. */
  get finished(): boolean {
    return this.player.finished;
  }

  /** Plays a clip by name from its first frame; the one already playing goes on unless `restart`. */
  play(name: string, restart = false): boolean {
    const clip = this.clips.find((c) => c.name === name);
    if (!clip) return false;
    if (!restart && this.player.clip === clip) return true;
    this.player.start(clip);
    this.apply();
    return true;
  }

  stop(): void {
    this.player.stop();
  }

  override update(elapsed: number): void {
    if (!this.started) {
      this.started = true;
      const first = this.clips.find((c) => c.name === this.defaultClip) ?? this.clips[0];
      if (first && !this.player.clip) this.play(first.name);
    }
    if (this.player.advance(elapsed * this.speed)) this.apply();
  }

  private started = false;

  private apply(): void {
    const frame = this.player.frame;
    const renderer = this.parent?.getBehaviour(SpriteRendererBehaviour);
    if (renderer && frame !== null) renderer.frame = frame;
  }

  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      clips: this.clips.map((c) => ({ ...c, frames: [...c.frames] })),
      defaultClip: this.defaultClip,
      speed: this.speed,
    };
  }

  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.clips = Array.isArray(jsonObject['clips']) ? jsonObject['clips'].map(SpriteClipPlayer.readClip) : [];
    this.defaultClip = jsonObject['defaultClip'] ?? '';
    this.speed = Number(jsonObject['speed'] ?? 1);
  }
}
