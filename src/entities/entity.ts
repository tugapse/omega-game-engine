import { PrefabOverrides, type PrefabOverrideSet } from '../prefab/prefab-overrides';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { JsonSerializable } from '../core/json-serializable';
import { Transform } from '../core/transform';
import { EntityType } from '../enums/entity-type.enum';
import { JsonSerializedData } from '../interfaces/json-serialized-data';

/**
 * The base class for all entities within the engine. It manages a transform, a collection of behaviours, and the entity's state within a scene.
 * @augments {JsonSerializable}
 */
export class SceneEntity extends JsonSerializable {
  /** Tells an entity apart without importing this class: a behaviour's field that holds one is saved as a reference. */
  public get isSceneEntity(): true {
    return true;
  }

  /**
   * Gets the type name of the entity, derived from its class name.
   * @returns {string} The name of the entity class.
   */
  public get type(): string {
    return this.constructor.name;
  }
  /**
   * Gets the static class name identifier for serialization and identification.
   * @returns {string} The static class name.
   */
  public static get className() {
    return 'SceneEntity';
  }

  /**
   * Creates a new SceneEntity instance with a given name and an optional transform.
   *
   * @param {string} [name="Entity"] - The name of the new entity.
   * @param {Transform} [transform] - The transform for the entity. A new one is created if none is provided.
   * @returns {SceneEntity} - The newly created SceneEntity instance.
   */
  public static instanciate(
    name: string = 'Entity',
    transform?: Transform,
  ): SceneEntity {
    if (!transform || transform instanceof Transform == false) {
      transform = new Transform();
    }
    return new SceneEntity(name, transform);
  }

  [key: string]: any;

  /**
   * A flag indicating if the entity has been destroyed.
   * @protected
   * @type {boolean}
   */
  protected destroyed: boolean = false;
  /**
   * The scene to which this entity belongs.
   * @type {import("./scene").Scene}
   */
  public scene!: import('./scene').Scene;
  /**
   * A flag indicating if the entity is active and should be updated.
   * @type {boolean}
   */
  public active: boolean = true;
  /**
   * A flag indicating if the entity should be rendered.
   * @type {boolean}
   */
  public show: boolean = true;
  /**
   * A tag used for identifying or grouping entities.
   * @type {string}
   */
  public tag: string = 'Entity';
  /**
   * A flag to determine if the entity should update in the editor.
   * @type {boolean}
   */
  public updateInEditor: boolean = false;
  /**
   * Made at run time by another entity's behaviour (a terrain's chunks): left
   * out of the saved scene and of the editor's hierarchy, since its owner
   * makes it again.
   */
  public transient: boolean = false;
  /**
   * Set on the root of entities placed from a prefab: the prefab's URI
   * (`asset://<id>`). Empty for anything else.
   */
  public prefabUri: string = '';
  /**
   * On the root of a linked prefab instance: prefab id → id in this scene,
   * for its entities, transforms and behaviours (so ids stay the same when
   * the instance is rebuilt from a changed prefab).
   */
  public prefabIds: { [prefabId: string]: string } = {};
  /** On the root of a linked prefab instance: what differs from the prefab (see `prefabOverrides`). */
  public prefabOverrides: PrefabOverrideSet | null = null;
  /** On the root of a linked prefab instance: hash of the prefab it was last built from. */
  public prefabHash: string = '';
  /**
   * A collection of behaviours attached to the entity.
   * @protected
   * @type {EntityBehaviour[]}
   */
  public behaviours: EntityBehaviour[] = [];
  /**
   * The unique identifier for the entity.
   * @protected
   * @type {string}
   */

  /**
   * The type of the entity (e.g., STATIC, DYNAMIC).
   * @type {EntityType | number}
   */
  public entityType: EntityType | number = EntityType.STATIC;

  /**
   * The transform component of the entity.
   * @type {Transform}
   */
  public transform: Transform;

  /**
   * Creates an instance of SceneEntity.
   * @param {string} name - The name of the entity.
   * @param {Transform} [transform=new Transform()] - The transform component.
   */
  constructor(name: string, transform: Transform = new Transform()) {
    super('SceneEntity');
    this.name = name;
    this.transform = transform;
    this.transform.parentEntity = this;
  }

  /**
   * Initializes the entity and all of its behaviours.
   * @returns {void}
   */
  public initialize(): void {
    for (const behaviour of this.behaviours) {
      behaviour.initialize();
    }
    this.destroyed = false;
    this.transform.updateMatrices();
    // A first frame for the behaviours that set themselves up in it (a sun, a terrain), in the editor too.
    for (const behaviour of this.behaviours) {
      if (behaviour.updatesOutsideGame) behaviour.update(0);
    }
  }

  /**
   * Updates the entity and its behaviours.
   * @param {number} ellapsed - The elapsed time in seconds since the last update.
   * @returns {void}
   */
  public update(ellapsed: number): void {
    if (!this.active) return;
    this.transform.updateMatrices();
    for (const behaviour of this.behaviours) {
      if (behaviour.active && (behaviour.updatesOutsideGame || behaviour.playPhase === 'ready')) behaviour.update(ellapsed);
    }
  }

  /**
   * While the scene is edited: updates only the behaviours that ask for it (`updatesInEditor`).
   * @param {number} ellapsed - The elapsed time in seconds since the last update.
   */
  public updateInEditMode(ellapsed: number): void {
    if (!this.active) return;
    const behaviours = this.behaviours.filter((b) => b.active && b.updatesInEditor && b.updatesOutsideGame);
    if (!behaviours.length) return;
    this.transform.updateMatrices();
    for (const behaviour of behaviours) behaviour.update(ellapsed);
  }

  /**
   * Draws the entity.
   * @returns {void}
   */
  public draw(): void {
    if (!this.active) return;
    for (const behaviour of this.behaviours.filter((b) => b.active)) {
      behaviour.draw();
    }
  }

  /**
   * Destroys the entity, cleaning up all attached behaviours.
   * @returns {void}
   */
  public destroy(): void {
    for (const behaviour of this.behaviours) {
      SceneEntity.stopPlaying(behaviour);
      behaviour.destroy();
    }
    this.destroyed = true;
  }

  /** Ends the game for a behaviour that had started, before it is destroyed. */
  private static stopPlaying(behaviour: EntityBehaviour): void {
    if (behaviour.playPhase !== 'idle') behaviour.stopPlay();
  }

  /**
   * Adds a new behaviour to the entity.
   * @param {EntityBehaviour} behaviour - The behaviour to add.
   * @returns {void}
   */
  public addBehaviour(behaviour: EntityBehaviour): void {
    behaviour.parent = this;
    behaviour.initialize();
    this.behaviours.push(behaviour);
  }

  /**
   * Removes a behaviour from the entity.
   * @param {EntityBehaviour} behaviour - The behaviour to remove.
   * @returns {void}
   */
  public removeBehaviour(behaviour: EntityBehaviour): void {
    const index = this.behaviours.indexOf(behaviour);
    if (index >= 0) {
      const [removed] = this.behaviours.splice(index, 1);
      if (removed) SceneEntity.stopPlaying(removed);
      removed?.destroy();
    }
  }

  /** The entities under this one, children first, then theirs, in order. */
  public descendants(): SceneEntity[] {
    const found: SceneEntity[] = [];
    for (const child of this.transform.children) {
      const entity = child.parentEntity;
      if (!entity) continue;
      found.push(entity, ...entity.descendants());
    }
    return found;
  }

  /** This entity and everything under it: itself first, then its `descendants()`. */
  public tree(): SceneEntity[] {
    return [this, ...this.descendants()];
  }

  /**
   * The first entity with this name under this one, at any depth.
   * @param name The entity's name.
   */
  public findChild(name: string): SceneEntity | undefined {
    return this.descendants().find((entity) => entity.name === name);
  }

  /**
   * Shows or hides this entity and everything under it.
   * @param visible True to show.
   */
  public setShown(visible: boolean): void {
    this.show = visible;
    for (const entity of this.descendants()) entity.show = visible;
  }

  /**
   * Retrieves all behaviours of a specific type from the collection.
   * @template T
   * @param {new (...args: any[]) => T} constructor - The constructor function of the type to filter by.
   * @returns {T[]} - An array of behaviours of the specified type.
   */
  public getBehaviours<T extends EntityBehaviour>(
    constructor: abstract new (...args: any[]) => T,
  ): T[] {
    return this.behaviours.filter((o): o is T => o instanceof constructor);
  }

  /**
   * Retrieves the first behaviour of a specific type from the collection.
   * @template T
   * @param {new (...args: any[]) => T} constructor - The constructor function of the type to filter by.
   * @returns {T | undefined} - The first behaviour found of the specified type, or undefined if none is found.
   */
  public getBehaviour<T extends EntityBehaviour>(
    constructor: abstract new (...args: any[]) => T,
  ): T | undefined {
    return this.behaviours.find((o): o is T => o instanceof constructor);
  }

  /**
   * Deserializes the entity's state from a JSON object.
   * @override
   * @param {JsonSerializedData} jsonObject - The JSON object to deserialize from.
   * @returns {void}
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { prefabIds, prefabOverrides, ...rest } = jsonObject;
    this.deserializeAutomatically(rest);
    this.prefabIds = prefabIds && typeof prefabIds === 'object' ? { ...prefabIds } : {};
    this.prefabOverrides = prefabOverrides && typeof prefabOverrides === 'object' ? PrefabOverrides.current(JSON.parse(JSON.stringify(prefabOverrides))) : null;
  }

  /**
   * Serializes the entity's state to a JSON object.
   * @override
   * @returns {JsonSerializedData} - The JSON object representation.
   */
  public override toJsonObject(): JsonSerializedData {
    const result = this.serializeAutomatically();
    delete result['prefabIds'];
    delete result['prefabOverrides'];
    if (this.prefabUri && Object.keys(this.prefabIds).length) {
      result['prefabIds'] = { ...this.prefabIds };
      if (this.prefabOverrides) result['prefabOverrides'] = JSON.parse(JSON.stringify(this.prefabOverrides));
    }
    result['behaviours'] = this.behaviours.map((b) => b.toJsonObject());
    console.debug('Serialized behaviour', result);
    return result;
  }

  /**
   * Creates a deep copy of the current SceneEntity instance.
   * @returns {SceneEntity} - A new SceneEntity instance that is a clone of the original.
   */
  public clone(): SceneEntity {
    const newEntity = SceneEntity.instanciate(this.name, this.transform);
    newEntity.fromJson(this.toJsonObject());
    return newEntity;
  }
}