import type { Scene } from '../entities/scene';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { EntityBehaviour } from './entity-behaviour';

/** A class of behaviour to look for: one of its own, or the base of several. */
export type BehaviourType<T extends EntityBehaviour> = abstract new (...args: any[]) => T;

/**
 * The base of a game's scripts. On top of `EntityBehaviour` it:
 *
 * - takes its class name from `static metadata.name`, so the constructor needs nothing;
 * - saves and loads its public fields by itself (fields whose name starts with `_` are left out),
 *   lists of plain data (numbers, text, plain objects) too;
 * - runs `update` only in the game, after `onStart` (no first frame on load, in the editor);
 * - finds the other behaviours of the scene: `find`, `findAll` and `need`.
 *
 * ```ts
 * export class Spinner extends ScriptBehaviour {
 *   static metadata: ClassMetadata = { name: "Spinner", type: ClassType.EntityBehaviour, path: "Scripts" };
 *
 *   @range(0, 360) speed = 90;
 *
 *   protected override onStart(): void { this.need(GameRules).onReset.on(() => this.reset()); }
 *   override update(elapsed: number): void { ... }
 * }
 * ```
 */
export abstract class ScriptBehaviour extends EntityBehaviour {
  /** What `need` found, so that it can be asked every frame. */
  private readonly _found = new Map<unknown, EntityBehaviour>();

  constructor() {
    super();
    const type = this.constructor as { metadata?: { name?: string }; name: string };
    this._className = type.metadata?.name ?? type.name;
  }

  /** Scripts update only in the game, after `onStart`. */
  override get updatesOutsideGame(): boolean {
    return false;
  }

  /** The scene of this behaviour's entity. */
  get scene(): Scene {
    return this.parent.scene;
  }

  /**
   * The first behaviour of this class in the scene, if there is one.
   * @param type The behaviour's class.
   */
  protected find<T extends EntityBehaviour>(type: BehaviourType<T>): T | undefined {
    return this.scene?.findBehaviour(type);
  }

  /**
   * Every behaviour of this class in the scene.
   * @param type The behaviour's class.
   */
  protected findAll<T extends EntityBehaviour>(type: BehaviourType<T>): T[] {
    return this.scene?.findBehaviours(type) ?? [];
  }

  /**
   * As `find`, for what the script cannot do without: it throws a clear
   * error when the scene has none. It looks once and remembers, so it can be
   * asked every frame.
   * @param type The behaviour's class.
   */
  protected need<T extends EntityBehaviour>(type: BehaviourType<T>): T {
    const known = this._found.get(type) as T | undefined;
    if (known?.parent?.scene === this.scene && known.parent.scene) return known;
    const found = this.find(type);
    if (!found) throw new Error(`${this.className} on "${this.parent?.name}" needs a ${type.name} in the scene.`);
    this._found.set(type, found);
    return found;
  }

  /** Every public field, and what `EntityBehaviour` saves. */
  override toJsonObject(): JsonSerializedData {
    const lists: JsonSerializedData = {};
    for (const key of Object.keys(this)) {
      if (key.startsWith('_') && !this._serializationIgnoreKeys.includes(key)) this._serializationIgnoreKeys.push(key);
      const value = this[key];
      if (Array.isArray(value) && !this._serializationIgnoreKeys.includes(key) && ScriptBehaviour.isPlain(value)) {
        lists[key] = JSON.parse(JSON.stringify(value));
      }
    }
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), ...lists };
  }

  /** Data that comes back the same from JSON: numbers, text, true/false, null, and lists and plain objects of them. */
  private static isPlain(value: unknown): boolean {
    if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) return true;
    if (Array.isArray(value)) return value.every((item) => ScriptBehaviour.isPlain(item));
    if (typeof value === 'object' && (value as object).constructor === Object) {
      return Object.values(value as object).every((item) => ScriptBehaviour.isPlain(item));
    }
    return false;
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    this.deserializeAutomatically(json);
  }
}
