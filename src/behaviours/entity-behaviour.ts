import type { GizmoHelper } from '../gizmos/gizmo-helper';
import { Transform } from '../core/transform';
import { SceneEntity } from '../entities/entity';
import { JsonSerializable } from '../core/json-serializable';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { v4 as uuidv4 } from 'uuid';
import { RenderLayer } from '../enums';

/** Where a behaviour is in the game's run: `idle` until the running scene starts it, then `started`, then `ready`. */
export type PlayPhase = 'idle' | 'started' | 'ready';

/**
 * Represents the base class for all components that define the behavior of an entity.
 * This class provides the foundational structure for creating custom scripts that can be attached to entities in the scene.
 * It includes lifecycle methods such as `initialize`, `update`, and `destroy`, as well as serialization functions.
 * @augments {JsonSerializable}
 */
export class EntityBehaviour extends JsonSerializable {
  /**
   * A static factory method to create an instance of the behaviour.
   * This method is intended to be overridden by subclasses to provide a way to create instances of the specific behaviour type.
   * @param {any} [args] - Optional arguments for instantiation.
   * @returns {EntityBehaviour}
   */
  static instanciate(args?: any): EntityBehaviour {
    return new EntityBehaviour();
  }

  [key: string]: any;
  /**
   * Indicates whether the behaviour is currently active.
   * An inactive behaviour will not have its `update` method called.
   * @type {boolean}
   */
  public active: boolean = true;

  /**
   * The render layer this behaviour belongs to.
   * This is used to determine the rendering order of the entity.
   * @type {RenderLayer}
   */
  public renderLayer: RenderLayer = RenderLayer.OPAQUE;
  /**
   * The parent entity to which this behaviour is attached.
   * @type {SceneEntity}
   */
  public parent!: SceneEntity;
  /**
   * A flag indicating if the behaviour has been initialized.
   * @protected
   * @type {boolean}
   */
  protected _initialized = false;

  /** Where the behaviour is in the game's run: not started yet, started, or ready. */
  private _playPhase: PlayPhase = 'idle';
  /** What to undo when the game stops for this behaviour (see `own`). */
  private _cleanups: (() => void)[] = [];

  /**
   * Gets the transform component of the parent entity.
   * This provides easy access to the position, rotation, and scale of the entity.
   * @type {Transform}
   */
  public get transform(): Transform {
    return this.parent?.transform;
  }

  /**
   * Creates an instance of EntityBehaviour.
   */
  constructor() {
    super('EntityBehaviour');
    this._uuid = uuidv4();
    this._serializationIgnoreKeys.push(
      'parent',
      '_initialized',
      '_serializationIgnoreKeys',
      '_playPhase',
      '_cleanups',
    );
  }

  /** Where the behaviour is in the game's run. Back to `idle` when it stops. */
  public get playPhase(): PlayPhase {
    return this._playPhase;
  }

  /**
   * The game starts for this behaviour: once, on the first frame it is
   * active in a running scene, before its first `update`. `initialize` runs
   * earlier, when the scene loads, in the editor too: game code goes here.
   */
  protected onStart(): void {}

  /**
   * Right after every behaviour that started in the same frame has run
   * `onStart`: the place to use other behaviours, which are set up by now.
   */
  protected onReady(): void {}

  /**
   * The game is over for this behaviour: its entity left the running scene,
   * the behaviour was removed, or the scene was destroyed (Stop in the
   * editor). Called once, before `destroy`, and only if it had started.
   * Pausing is not a stop. What `own` was given is undone right after.
   */
  protected onStop(): void {}

  /**
   * Keeps something to undo when the game stops for this behaviour, such as
   * a listener (`own(signal.on(...))`) or a timer.
   * @param cleanup Called once, after `onStop`.
   */
  protected own(cleanup: () => void): void {
    this._cleanups.push(cleanup);
  }

  /**
   * Draws helpers for whoever edits the scene, such as a path or a spawn
   * point. The editor calls it on every frame of its Scene view; a game never
   * does, and one built by the Omega Editor does not have its code. `onStart`
   * may not have run: only what the inspector shows can be counted on.
   * @param gizmos Draws in world space, unless its `matrix` is changed.
   */
  public onDrawGizmos(gizmos: GizmoHelper): void {}

  /**
   * As `onDrawGizmos`, only while the entity or one it is inside of is
   * selected: the range of a turret, the size of a zone.
   * @param gizmos Draws in world space, unless its `matrix` is changed.
   */
  public onDrawGizmosSelected(gizmos: GizmoHelper): void {}

  /** Run by the running scene: see `onStart`. */
  public startPlay(): void {
    this._playPhase = 'started';
    this.onStart();
  }

  /** Run by the running scene: see `onReady`. */
  public readyPlay(): void {
    this._playPhase = 'ready';
    this.onReady();
  }

  /** Run when the behaviour leaves the game: see `onStop`. */
  public stopPlay(): void {
    this._playPhase = 'idle';
    try {
      this.onStop();
    } finally {
      for (const cleanup of this._cleanups.splice(0)) cleanup();
    }
  }

  /**
   * Initializes the behaviour.
   * This method is called once when the behaviour is first added to an entity.
   * @returns {boolean} - True if initialization is successful.
   */
  public initialize(): boolean {
    return (this._initialized = true);
  }

  /**
   * Updates the behaviour every frame.
   * This method is called on every frame for active behaviours.
   * @param {number} elapsed - The time elapsed since the last frame in seconds.
   */
  public update(elapsed: number): void {}

  /**
   * True when this behaviour's `update` also runs while the scene is edited (not playing),
   * without its entity's `updateInEditor`, which runs every behaviour of the entity, scripts
   * included. An animation preview says so; game logic should not.
   * @returns {boolean} False by default.
   */
  public get updatesInEditor(): boolean {
    return false;
  }

  /**
   * True when the behaviour also updates outside the game run: an `update(0)` as
   * the entity is initialised, even in the editor, and whatever updates it before
   * `onStart` (the main camera's update in the editor). Built-in behaviours set
   * themselves up that way. Scripts (`ScriptBehaviour`) say no, so their `update`
   * runs only in the game, after `onStart` and `onReady`.
   * @returns {boolean} True by default.
   */
  public get updatesOutsideGame(): boolean {
    return true;
  }

  /**
   * Behind a loading screen, a step of the work without which its entity would
   * be seen half made: tiles, a level made by a script. Called several times a
   * frame, before the scene is shown and before `onStart`, until it returns true.
   * Files and shaders asked for are waited for without it.
   * @returns {boolean} True when there is nothing left to do.
   */
  public prepareToShow(): boolean {
    return true;
  }

  /**
   * Updates the behaviour specifically for editor mode.
   * This method is called on every frame when the engine is in editor mode.
   * @param {number} elapsed - The time elapsed since the last frame in seconds.
   */
  public updateEditor(elapsed: number): void {}

  /**
   * Draws any visual representation of the behaviour.
   * This is often used for debugging purposes, such as drawing bounding boxes or other gizmos.
   */
  public draw(): void {}

  /**
   * Cleans up resources used by the behaviour.
   * This method is called when the behaviour is about to be destroyed.
   */
  public destroy(): void {}

  /**
   * Serializes the behaviour's state to a JSON object.
   * This is used for saving the scene or entity state.
   * @override
   * @returns {JsonSerializedData} - The JSON object representation.
   */
  public override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      active: this.active,
      uuid: this.uuid,
    };
  }

  /**
   * Deserializes the behaviour's state from a JSON object.
   * This is used for loading a scene or entity state.
   * @override
   * @param {JsonSerializedData} jsonObject - The JSON object to deserialize from.
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.active = jsonObject['active'];
    this._uuid = jsonObject['uuid'];
  }

  /**
   * Creates a clone of the behaviour.
   * This method should be overridden by subclasses to implement deep cloning of the behaviour.
   * @returns {EntityBehaviour | null} - A new instance of the behaviour or null if not implemented.
   */
  public clone(): EntityBehaviour | null {
    return null;
  }
}