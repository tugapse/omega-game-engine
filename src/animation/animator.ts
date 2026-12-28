import { LoadingWork } from '../core/loading/loading-work';
import { quat } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { Resources } from '../core/resources/resources';
import { Transform } from '../core/transform';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { AnimationChannel, AnimationClip } from './animation-clip';
import { AnimationSampler } from './animation-sampler';
import { TrackPlayer } from './tracks/track-player';
import { ModelPartUri } from '../core/model/model-part-uri';
import { AnimatorControllerData, AnimatorControllers, AnimatorState } from './controller/animator-controller';
import { AnimatorStateMachine } from './controller/animator-state-machine';

/** A minimal typed event: `subscribe` returns a function that unsubscribes. */
export class AnimationEvent<T> {
  private listeners: ((value: T) => void)[] = [];
  /**
   * Subscribes a listener function to the event.
   * @param listener The function to call when the event is emitted.
   * @returns A function that, when called, unsubscribes the listener.
   */
  subscribe(listener: (value: T) => void): () => void {
    this.listeners.push(listener);
    return () => { this.listeners = this.listeners.filter((l) => l !== listener); };
  }
  /**
   * Emits the event with the given value, notifying all subscribed listeners.
   * @param value The data associated with the event.
   */
  emit(value: T): void {
    for (const l of [...this.listeners]) l(value);
  }
}

/** A clip being played: its time and its weight in a crossfade. */
interface PlayState {
  clip: AnimationClip;
  time: number;
  weight: number;
  /** Key index per channel, so sampling forward is O(1). */
  hints: number[];
  /** Bone per channel (null when no bone has the channel's name). */
  targets: (Transform | null)[];
  loop: boolean;
  finished: boolean;
  /** Multiplies the Animator's speed (a controller state's speed). */
  speed: number;
  /** Clip time played since it started, never wrapped: how far a controller state has gone. */
  played: number;
  /** The clip's tracks on the entities they animate. */
  tracks: TrackPlayer | null;
  /** Index of the root bone's translation channel (-1 if none), for `inPlace`. */
  rootChannel: number;
}

/**
 * Plays animation clips on the bones under its entity (the model's root).
 *
 * Clips come from model files: `clipUris` lists `<model>#anim/<n>`, and an
 * animation exported on its own (Mixamo "Without Skin") works on any
 * character with the same bone names. Channels find their bone by entity
 * name among the entity's descendants.
 *
 * ```ts
 * const anim = this.parent.getBehaviour(Animator)!;
 * anim.play('Walk');
 * anim.crossFade('Run', 0.25);
 * ```
 *
 * With a `controller`, a state machine picks the clips: a script only sets its parameters.
 *
 * ```ts
 * anim.set('speed', 3.2);
 * anim.trigger('jump');
 * ```
 */
export class Animator extends EntityBehaviour {
  /**
   * Creates a new instance of Animator.
   * @returns {Animator} A new Animator instance.
   */
  static override instanciate(): Animator {
    return new Animator();
  }
  protected override _className = 'Animator';

  /** The clips this animator can play, as model part URIs (`<model>#anim/<n>`) or `.anim` files. */
  public clipUris: string[] = [];
  /**
   * The name each clip of `clipUris` plays by, at the same place; empty (or missing) keeps the
   * name in its file. Clips from different files often share one ("Animation", "mixamo.com").
   */
  public clipNames: string[] = [];
  /** The clip played on start: a clip name, or empty for the first clip. */
  public defaultClip = '';
  public playOnStart = true;
  /** Playback speed: 1 is normal, 0 freezes, negative plays backwards. */
  public speed = 1;
  public loop = true;
  /** Also animate in the editor, without pressing Play. */
  public playInEditor = false;
  /**
   * Keep the character in place: the root bone (e.g. Mixamo's Hips) keeps
   * its horizontal position from the first frame, so walks and dances don't
   * move the model away. Height (crouch, jump) still animates.
   */
  public inPlace = false;

  /**
   * The state machine that picks the clips (states, transitions, parameters), or null to play
   * clips only from code. Edit it in place; give a new one with `useController`.
   */
  public controller: AnimatorControllerData | null = null;

  /** Fired when the controller enters a state (its name). */
  public readonly onStateChanged = new AnimationEvent<string>();
  /** Fired when a clip without loop reaches its end. */
  public readonly onFinished = new AnimationEvent<AnimationClip>();
  /** Fired each time a looping clip wraps round. */
  public readonly onLoop = new AnimationEvent<AnimationClip>();

  private machine: AnimatorStateMachine | null = null;
  private clips: AnimationClip[] = [];
  /** Clips added with addClip: kept when (re)initialising loads the clipUris. */
  private codeClips: AnimationClip[] = [];
  private current: PlayState | null = null;
  private previous: PlayState | null = null;
  private fadeDuration = 0;
  private fadeTime = 0;
  private bonesByName = new Map<string, Transform>();
  private loading: Promise<void> | null = null;
  private readonly value = new Float32Array(4);
  private readonly blendA = new Float32Array(4);
  private readonly q1 = quat.create();
  private readonly q2 = quat.create();

  constructor() {
    super();
    this._serializationIgnoreKeys.push('onStateChanged', 'machine', 'onFinished', 'onLoop', 'clips', 'codeClips', 'current', 'previous', 'fadeDuration', 'fadeTime', 'bonesByName', 'loading', 'value', 'blendA', 'q1', 'q2');
  }

  /**
   * Gets the list of all loaded animation clips.
   * @returns {readonly AnimationClip[]} The array of available clips.
   */
  get clipList(): readonly AnimationClip[] {
    return this.clips;
  }

  /**
   * Gets the currently playing animation clip (the one fading in during a crossfade).
   * @returns {AnimationClip | null} The current clip, or null if none is playing.
   */
  get currentClip(): AnimationClip | null {
    return this.current?.clip ?? null;
  }

  /**
   * Gets the current playback time in seconds of the active clip.
   * @returns {number} The current time.
   */
  get time(): number {
    return this.current?.time ?? 0;
  }
  /**
   * Sets the playback time, jumping the animation to the specified time.
   * @param {number} seconds The time in seconds to jump to.
   */
  set time(seconds: number) {
    if (!this.current) return;
    this.current.time = seconds;
    this.current.finished = false;
    this.apply();
  }

  /**
   * Returns a promise that resolves when all animation clips have been loaded.
   * @returns {Promise<void>} A promise that resolves upon loading completion.
   */
  whenLoaded(): Promise<void> {
    return this.loading ?? Promise.resolve();
  }

  /** It animates in the editor when asked to (playInEditor), without the entity's other behaviours. */
  override get updatesInEditor(): boolean {
    return this.playInEditor;
  }

  /**
   * Initializes the animator, loading clips if configured.
   * @returns {boolean} True if initialization was successful.
   */
  override initialize(): boolean {
    const ok = super.initialize();
    this.loading = LoadingWork.track(this.loadClips()).catch((error) => console.error('Animator: cannot load clips', error));
    return ok;
  }

  /** What was playing, going on with the clip of that name as it is loaded now (its file may have changed). */
  private renewed(state: PlayState | null): PlayState | null {
    const clip = state && this.getClip(state.clip.name);
    if (!state || !clip || clip === state.clip) return state;
    const { speed, played, weight, finished } = state;
    return { ...this.stateFor(clip, state.loop), time: Math.min(state.time, clip.duration), speed, played, weight, finished };
  }

  /** A clip by its address; null (with a warning) when there is none there. */
  private async readClip(uri: string): Promise<AnimationClip | null> {
    const part = ModelPartUri.parse(uri);
    if (part?.kind === 'anim') return (await Resources.for().getModel(part.modelUri)).clips[part.index] ?? null;
    try {
      return await Resources.for().getAnimation(uri);
    } catch (error) {
      // One missing file does not take the other clips away.
      console.warn(`Animator: "${uri}" is not <model>#anim/<n> or an animation file`, error);
      return null;
    }
  }

  /**
   * Loads all animation clips specified in `clipUris` from the resources.
   * @returns {Promise<void>} A promise that resolves when all clips are loaded.
   */
  private async loadClips(): Promise<void> {
    const clips: AnimationClip[] = [];
    for (const [i, uri] of this.clipUris.entries()) {
      const clip = await this.readClip(uri);
      if (!clip) continue;
      // The model's clip is shared: a name of this animator's goes on a copy (same channels).
      const name = this.clipNames[i];
      clips.push(name && name !== clip.name ? new AnimationClip(name, clip.channels, clip.duration, clip.tracks, clip.loop) : clip);
    }
    this.clips = [...clips, ...this.codeClips];
    this.current = this.renewed(this.current);
    this.previous = this.renewed(this.previous);
    const machine = this.stateMachine();
    if (this.playOnStart && machine?.controller.states.length) {
      // A controller starts over each time (a clip previewed in the editor does not count).
      machine.resetValues();
      this.enterState(machine.controller.defaultState, 0);
    } else if (this.playOnStart && clips.length && !this.current) this.play(this.defaultClip || clips[0].name);
  }

  /**
   * Loads the clips again after `clipUris` or `clipNames` changed (an editor's clip list).
   * What is playing goes on if its clip is still there, by name.
   * @returns {Promise<void>} A promise that resolves when the clips are loaded.
   */
  reloadClips(): Promise<void> {
    const playing = this.current?.clip.name;
    this.loading = this.loadClips()
      .then(() => {
        if (playing && !this.getClip(playing)) this.stop();
      })
      .catch((error) => console.error('Animator: cannot load clips', error));
    return this.loading;
  }

  /**
   * Adds a clip to be played at runtime, bypassing URI loading.
   * @param {AnimationClip} clip The animation clip to add.
   */
  addClip(clip: AnimationClip): void {
    this.codeClips.push(clip);
    this.clips.push(clip);
  }

  /** The controller state the Animator is in ('' without a controller or before it starts). */
  get state(): string {
    return this.machine?.state?.name ?? '';
  }

  /**
   * Gives the Animator another controller (or none), keeping the parameter values it still has.
   * @param controller The controller; null plays clips only from code.
   */
  useController(controller: AnimatorControllerData | null): void {
    this.controller = controller;
    this.stateMachine();
  }

  /**
   * Sets a controller parameter: a number for a float, true/false for a bool.
   * @returns False when the controller has no such parameter.
   */
  set(name: string, value: number | boolean): boolean {
    return this.stateMachine()?.set(name, value) ?? false;
  }

  /** A controller parameter's value (undefined when there is no such parameter). */
  get(name: string): number | boolean | undefined {
    return this.stateMachine()?.values.get(name);
  }

  /** Sets a trigger: it stays set until a transition uses it. */
  trigger(name: string): boolean {
    return this.set(name, true);
  }

  /** Unsets a trigger no transition used. */
  resetTrigger(name: string): boolean {
    return this.set(name, false);
  }

  /**
   * Goes to a controller state now, blending its clip in over `duration` seconds.
   * @returns False when there is no such state or its clip is not loaded.
   */
  enterState(name: string, duration = 0.25): boolean {
    const machine = this.stateMachine();
    const state = machine?.enter(name);
    if (!state) return false;
    return this.playState(state, duration);
  }

  /** The state machine for the current controller, made or brought up to date. */
  private stateMachine(): AnimatorStateMachine | null {
    if (!this.controller) return (this.machine = null);
    if (!this.machine) this.machine = new AnimatorStateMachine(this.controller);
    else if (this.machine.controller !== this.controller) this.machine.replace(this.controller);
    return this.machine;
  }

  /** Plays a state's clip with its speed and loop. */
  private playState(state: AnimatorState, duration: number): boolean {
    const ok = duration > 0 && this.current ? this.crossFade(state.clip, duration, { loop: state.loop }) : this.play(state.clip, { loop: state.loop });
    if (!ok || !this.current) return false;
    this.current.speed = state.speed;
    this.onStateChanged.emit(state.name);
    return true;
  }

  /** Lets the controller take a transition, from how far the current clip has played. */
  private runController(): void {
    const machine = this.stateMachine();
    if (!machine?.state) return;
    const clip = this.current?.clip;
    const normalized = clip && clip.duration > 0 ? (this.current!.played / clip.duration) : 0;
    const t = machine.next(normalized);
    if (t && machine.state) this.playState(machine.state, t.duration);
  }

  /**
   * Finds a loaded clip by name or index.
   * @param {string | number} nameOrIndex The name or index of the clip.
   * @returns {AnimationClip | undefined} The found clip, or undefined if not found.
   */
  getClip(nameOrIndex: string | number): AnimationClip | undefined {
    return typeof nameOrIndex === 'number' ? this.clips[nameOrIndex] : this.clips.find((c) => c.name === nameOrIndex);
  }

  /**
   * Starts a clip from the beginning, immediately stopping any currently playing animation.
   * @param {string | number} nameOrIndex The name or index of the clip to play.
   * @param {object} [options={}] Playback options, including loop state.
   * @param {boolean} [options.loop=this.loop] Whether the clip should loop.
   * @returns {boolean} True if the clip was successfully started, false otherwise.
   */
  play(nameOrIndex: string | number, options: { loop?: boolean } = {}): boolean {
    const clip = this.getClip(nameOrIndex);
    if (!clip) { console.warn(`Animator: no clip "${nameOrIndex}"`); return false; }
    this.current = this.stateFor(clip, options.loop ?? clip.loop ?? this.loop);
    this.previous = null;
    this.fadeDuration = 0;
    this.apply();
    return true;
  }

  /**
   * Blends smoothly from the current clip to a new clip over a specified duration.
   * @param {string | number} nameOrIndex The name or index of the target clip.
   * @param {number} [duration=0.25] The duration of the crossfade in seconds.
   * @param {object} [options={}] Playback options, including loop state.
   * @param {boolean} [options.loop=this.loop] Whether the target clip should loop.
   * @returns {boolean} True if the crossfade was initiated, false otherwise.
   */
  crossFade(nameOrIndex: string | number, duration = 0.25, options: { loop?: boolean } = {}): boolean {
    const clip = this.getClip(nameOrIndex);
    if (!clip) { console.warn(`Animator: no clip "${nameOrIndex}"`); return false; }
    if (!this.current || duration <= 0) return this.play(nameOrIndex, options);
    if (this.current.clip === clip && !this.previous) return true;
    this.previous = this.current;
    this.current = this.stateFor(clip, options.loop ?? clip.loop ?? this.loop);
    this.fadeDuration = duration;
    this.fadeTime = 0;
    return true;
  }

  /**
   * Stops all animation playback, freezing the bones in their current pose.
   */
  stop(): void {
    this.current = null;
    this.previous = null;
  }

  /**
   * Checks if any animation is currently playing, optionally filtering by clip name.
   * @param {string} [name] Optional name of the clip to check for.
   * @returns {boolean} True if an animation is playing, false otherwise.
   */
  isPlaying(name?: string): boolean {
    if (!this.current || this.current.finished) return false;
    return !name || this.current.clip.name === name;
  }

  /**
   * Updates the animator state based on elapsed time.
   * @param {number} elapsed The time elapsed since the last update in seconds.
   */
  override update(elapsed: number): void {
    // While editing, only animate when asked to (playInEditor).
    if (!this.parent?.scene?.isRunning && !this.playInEditor) return;
    this.advance(elapsed);
  }

  /**
   * Advances the animation time and updates the bone poses based on elapsed time.
   * @param {number} elapsed The time elapsed since the last update in seconds.
   */
  advance(elapsed: number): void {
    this.runController();
    if (!this.current) return;
    for (const state of [this.current, this.previous]) {
      if (state) this.step(state, elapsed * this.speed * state.speed);
    }
    if (this.previous) {
      this.fadeTime += Math.abs(elapsed * this.speed);
      const w = Math.min(1, this.fadeTime / this.fadeDuration);
      this.current.weight = w;
      if (w >= 1) this.previous = null;
    }
    this.apply();
  }

  /**
   * Steps a single animation state forward by a given delta time.
   * @param {PlayState} state The state to advance.
   * @param {number} dt The delta time to advance by.
   */
  private step(state: PlayState, dt: number): void {
    if (state.finished) return;
    const d = state.clip.duration;
    state.time += dt;
    state.played += Math.abs(dt);
    if (d <= 0) return;
    if (state.loop) {
      if (state.time >= d || state.time < 0) {
        state.time = ((state.time % d) + d) % d;
        if (state === this.current) this.onLoop.emit(state.clip);
      }
    } else if (state.time >= d || (state.time <= 0 && dt < 0)) {
      state.time = Math.min(Math.max(state.time, 0), d);
      state.finished = true;
      if (state === this.current) this.onFinished.emit(state.clip);
    }
  }

  /**
   * Determines the necessary targets and initial state for a given clip.
   * @param {AnimationClip} clip The clip to prepare the state for.
   * @param {boolean} loop Whether the clip should loop.
   * @returns {PlayState} The initialized state for the clip.
   */
  private stateFor(clip: AnimationClip, loop: boolean): PlayState {
    if (!this.bonesByName.size) this.collectBones();
    let targets = clip.channels.map((c) => this.bonesByName.get(c.target) ?? this.bonesByName.get(Animator.boneAlias(c.target)) ?? null);
    if (targets.some((t) => !t)) {
      this.collectBones(); // bones added since (or renamed): look again
      targets = clip.channels.map((c) => this.bonesByName.get(c.target) ?? this.bonesByName.get(Animator.boneAlias(c.target)) ?? null);
    }
    // The root bone: the translated bone closest to this entity.
    const depth = (t: Transform | null) => { let d = 0; for (let p = t; p && p !== this.parent?.transform; p = p.parent) d++; return t ? d : Infinity; };
    let rootChannel = -1;
    clip.channels.forEach((c, i) => {
      if (c.property === 'translation' && targets[i] && (rootChannel < 0 || depth(targets[i]) < depth(targets[rootChannel]))) rootChannel = i;
    });
    const tracks = clip.tracks.length && this.parent ? new TrackPlayer(this.parent, clip.tracks) : null;
    return { clip, tracks, time: this.speed < 0 ? clip.duration : 0, weight: 1, hints: clip.channels.map(() => 0), targets, loop, finished: false, rootChannel, speed: 1, played: 0 };
  }

  /**
   * Scans the entity hierarchy starting from the parent to map all relevant transforms (bones) by name.
   */
  private collectBones(): void {
    this.bonesByName.clear();
    const visit = (t: Transform) => {
      const entity = t.parentEntity;
      if (entity && !this.bonesByName.has(entity.name)) this.bonesByName.set(entity.name, t);
      // FBX writes "mixamorig:Hips", COLLADA "mixamorig_Hips": accept either.
      const alias = entity ? Animator.boneAlias(entity.name) : '';
      if (entity && !this.bonesByName.has(alias)) this.bonesByName.set(alias, t);
      for (const child of t.children) visit(child);
    };
    if (this.parent) visit(this.parent.transform);
  }

  /**
   * Samples the playing clips, blends them if necessary, and applies the resulting transforms to the bones.
   */
  private apply(): void {
    const current = this.current;
    if (!current) return;
    const previous = this.previous;
    // During a crossfade, bones animated by the old clip blend towards the new one.
    const blend = new Map<Transform, Map<string, Float32Array>>();
    if (previous && current.weight < 1) {
      previous.clip.channels.forEach((channel, i) => {
        const bone = previous.targets[i];
        if (!bone) return;
        previous.hints[i] = AnimationSampler.sample(channel, previous.time, this.blendA, previous.hints[i]);
        if (this.inPlace && i === previous.rootChannel) {
          const first = Animator.firstKey(channel);
          this.blendA[0] = first[0];
          this.blendA[2] = first[2];
        }
        let perBone = blend.get(bone);
        if (!perBone) blend.set(bone, (perBone = new Map()));
        perBone.set(channel.property, Float32Array.from(this.blendA));
      });
    }
    current.clip.channels.forEach((channel, i) => {
      const bone = current.targets[i];
      if (!bone) return;
      current.hints[i] = AnimationSampler.sample(channel, current.time, this.value, current.hints[i]);
      if (this.inPlace && i === current.rootChannel) {
        const first = Animator.firstKey(channel);
        this.value[0] = first[0];
        this.value[2] = first[2];
      }
      const from = blend.get(bone)?.get(channel.property);
      if (from) this.mix(channel, from, this.value, current.weight);
      this.write(bone, channel, this.value);
    });
    const fading = previous && current.weight < 1 ? previous.tracks?.valuesAt(previous.time) : undefined;
    // While the scene is edited the tracks' values are the scene's own: writing them would save them with it.
    if (this.parent?.scene && !this.parent.scene.isRunning) return;
    current.tracks?.apply(current.time, fading, current.weight);
  }

  /**
   * Mixes the transformation data from a previous state (`from`) into the current state (`to`) based on the weight.
   * @param {AnimationChannel} channel The channel being processed.
   * @param {Float32Array} from The transformation data from the previous clip.
   * @param {Float32Array} to The transformation data being written to (current clip's result).
   * @param {number} w The blend weight (0 to 1).
   */
  private mix(channel: AnimationChannel, from: Float32Array, to: Float32Array, w: number): void {
    if (channel.property === 'rotation') {
      quat.set(this.q1, from[0], from[1], from[2], from[3]);
      quat.set(this.q2, to[0], to[1], to[2], to[3]);
      quat.slerp(this.q1, this.q1, this.q2, w);
      to.set(this.q1);
    } else {
      for (let k = 0; k < 3; k++) to[k] = from[k] + (to[k] - from[k]) * w;
    }
  }

  /**
   * Writes the calculated transformation values into the local transform of the target bone.
   * @param {Transform} bone The bone whose transform needs updating.
   * @param {AnimationChannel} channel The channel defining the property being set.
   * @param {Float32Array} v The calculated transformation vector (position, scale, or quaternion components).
   */
  private write(bone: Transform, channel: AnimationChannel, v: Float32Array): void {
    if (channel.property === 'translation') bone.setLocalPosition(v[0], v[1], v[2]);
    else if (channel.property === 'scale') bone.setLocalScale(v[0], v[1], v[2]);
    else bone.setLocalRotationQuat(quat.set(this.q1, v[0], v[1], v[2], v[3]));
  }

  /**
   * Serializes the animator's state into a JSON object for persistence.
   * @returns {JsonSerializedData} The serialized data structure.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      clipUris: [...this.clipUris],
      ...(this.controller ? { controller: AnimatorControllers.clone(this.controller) } : {}),
      ...(this.clipNames.some(Boolean) ? { clipNames: this.clipUris.map((_, i) => this.clipNames[i] ?? '') } : {}),
      defaultClip: this.defaultClip,
      playOnStart: this.playOnStart,
      speed: this.speed,
      loop: this.loop,
      playInEditor: this.playInEditor,
      inPlace: this.inPlace,
    };
  }

  /**
   * Deserializes the animator's state from a JSON object.
   * @param {JsonSerializedData} jsonObject The data structure to load from.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.clipUris = [...(jsonObject['clipUris'] ?? [])];
    this.useController(AnimatorControllers.normalize(jsonObject['controller']));
    this.clipNames = [...(jsonObject['clipNames'] ?? [])];
    this.defaultClip = jsonObject['defaultClip'] ?? '';
    this.playOnStart = jsonObject['playOnStart'] ?? true;
    this.speed = jsonObject['speed'] ?? 1;
    this.loop = jsonObject['loop'] ?? true;
    this.playInEditor = jsonObject['playInEditor'] ?? false;
    this.inPlace = jsonObject['inPlace'] ?? false;
  }

  /** The first key's value of a translation channel (skipping a cubic in-tangent). */
  private static firstKey(channel: AnimationChannel): Float32Array {
    const o = channel.interpolation === 'CUBICSPLINE' ? 3 : 0;
    return channel.values.subarray(o, o + 3);
  }

  /** A bone name with ':' written as '_', so FBX and COLLADA names match. */
  private static boneAlias(name: string): string {
    return name.replace(/:/g, '_');
  }
}