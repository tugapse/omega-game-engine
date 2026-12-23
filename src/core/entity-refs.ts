/**
 * @fileoverview A behaviour's field that holds an entity is saved as the entity's id, not as a
 * copy of it: `{ "$entity": "<uuid>" }`. Loading leaves the field null and remembers the id;
 * once every entity of the scene (or of the prefab being placed) exists, `EntityRefs.resolve`
 * gives the field its entity. Inside a prefab the ids are those of the prefab's own entities,
 * which placing it renames, references included.
 */

/** The key of a saved reference. */
export const ENTITY_REF = '$entity';

/** A reference as it is saved. */
export interface SavedEntityRef {
  [ENTITY_REF]: string;
}

/** What an entity has that a reference needs. */
interface Referable {
  readonly uuid: string;
  readonly isSceneEntity?: boolean;
}

/** The fields that hold an entity, while it is not found yet. */
export class EntityRefs {
  /** The id each field waits for, by the object it is in. */
  private static readonly waiting = new WeakMap<object, Map<string, string>>();

  /** Whether a value is an entity (and so is saved as a reference). */
  static isEntity(value: unknown): value is Referable {
    return !!value && typeof value === 'object' && (value as Referable).isSceneEntity === true;
  }

  /** Whether a saved value is a reference. */
  static isSaved(value: unknown): value is SavedEntityRef {
    return !!value && typeof value === 'object' && typeof (value as SavedEntityRef)[ENTITY_REF] === 'string';
  }

  /** The reference to an entity, as it is saved. */
  static save(entity: Referable): SavedEntityRef {
    return { [ENTITY_REF]: entity.uuid };
  }

  /**
   * Has a field wait for an entity. Called while loading: the field stays null until `resolve`.
   * @param target The object the field is in.
   * @param key The field.
   * @param id The entity's id.
   */
  static wait(target: object, key: string, id: string): void {
    let fields = EntityRefs.waiting.get(target);
    if (!fields) EntityRefs.waiting.set(target, (fields = new Map()));
    fields.set(key, id);
  }

  /** The id a field still waits for: saving it again keeps the reference. */
  static waitingFor(target: object, key: string): string | undefined {
    return EntityRefs.waiting.get(target)?.get(key);
  }

  /** Stops a field waiting: it was given an entity, or emptied on purpose. */
  static forget(target: object, key: string): void {
    EntityRefs.waiting.get(target)?.delete(key);
  }

  /**
   * Gives the fields of these objects the entities they wait for.
   * @param targets The behaviours (and anything else loaded with references).
   * @param find The entity with an id, if there is one.
   * @returns The references that were not found: their fields stay null, and keep the id.
   */
  static resolve(targets: Iterable<object>, find: (id: string) => object | undefined): string[] {
    const missing: string[] = [];
    for (const target of targets) {
      const fields = EntityRefs.waiting.get(target);
      if (!fields) continue;
      for (const [key, id] of fields) {
        const entity = find(id);
        if (!entity) {
          missing.push(`${(target as { className?: string }).className ?? 'object'}.${key} → ${id}`);
          continue;
        }
        (target as Record<string, unknown>)[key] = entity;
        fields.delete(key);
      }
    }
    return missing;
  }
}
