import { JsonSerializedData } from '../interfaces/json-serialized-data';

/**
 * What a linked prefab instance changes from its prefab. Entities and
 * behaviours are named by their **prefab** ids (stable when the prefab is
 * edited); values are in the instance's id space (a reference to another
 * entity of the instance holds that entity's instance id).
 * @interface
 */
export interface PrefabOverrideSet {
  /** A value changed on an entity: `path` inside its JSON; behaviours as `['behaviours', <prefab behaviour id>, ...]`. `value` undefined: the key was removed. */
  changes: { target: string; path: string[]; value?: unknown }[];
  /** Entities that exist only in the instance (full JSON, instance ids). */
  added: JsonSerializedData[];
  /** Behaviours added to a prefab entity (full JSON, instance ids). */
  addedBehaviours: { target: string; behaviour: JsonSerializedData }[];
  /** Prefab entities deleted from the instance. */
  removed: string[];
  /** Behaviours deleted from a prefab entity. */
  removedBehaviours: { target: string; id: string }[];
}

/**
 * Creates an empty set of prefab overrides.
 * @returns {PrefabOverrideSet} An empty override set.
 */
export function emptyOverrides(): PrefabOverrideSet {
  return { changes: [], added: [], addedBehaviours: [], removed: [], removedBehaviours: [] };
}

/**
 * Calculates the total number of overrides present in a PrefabOverrideSet.
 * @param {PrefabOverrideSet | null | undefined} o The override set to count.
 * @returns {number} The total count of changes, additions, removals, etc.
 */
export function overrideCount(o: PrefabOverrideSet | null | undefined): number {
  if (!o) return 0;
  return o.changes.length + o.added.length + o.addedBehaviours.length + o.removed.length + o.removedBehaviours.length;
}

/** Keys that are identity or link data, never overrides. */
const ENTITY_SKIP = new Set(['uuid', '_uuid', 'behaviours', 'prefabUri', 'prefabIds', 'prefabOverrides', 'prefabHash']);
const BEHAVIOUR_SKIP = new Set(['uuid', '_uuid']);

/**
 * Retrieves the unique identifier (UUID or _UUID) from a serialized JSON object.
 * @param {any} json The JSON object to inspect.
 * @returns {string | undefined} The ID string if found, otherwise undefined.
 */
export function idOf(json: any): string | undefined {
  return typeof json?.uuid === 'string' ? json.uuid : typeof json?._uuid === 'string' ? json._uuid : undefined;
}

/**
 * Checks if a given value is a plain JavaScript object (and not an array or null).
 * @param {unknown} v The value to check.
 * @returns {v is Record<string, unknown>} True if the value is a plain object.
 */
function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Performs a deep equality check between two values. Handles primitive types, arrays, and plain objects.
 * @param {unknown} a The first value.
 * @param {unknown} b The second value.
 * @returns {boolean} True if the values are deeply equal.
 */
function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-6;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => equal(v, b[i]));
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) if (!equal(a[k], b[k])) return false;
    return true;
  }
  return false;
}

/**
 * Recursively calculates the differences between a base object (prefab) and an instance object.
 * Differences are recorded in the 'out' array.
 * @param {Record<string, unknown>} base The base (prefab) object.
 * @param {Record<string, unknown>} inst The instance object.
 * @param {string[]} path The current path in the object structure.
 * @param {Set<string>} skip A set of keys to ignore during comparison.
 * @param {{ path: string[]; value?: unknown }[]} out The array to push differences into.
 */
function diffObject(base: Record<string, unknown>, inst: Record<string, unknown>, path: string[], skip: Set<string>, out: { path: string[]; value?: unknown }[]): void {
  const keys = new Set([...Object.keys(base), ...Object.keys(inst)]);
  for (const key of keys) {
    if (skip.has(key)) continue;
    const a = base[key];
    const b = inst[key];
    if (isPlainObject(a) && isPlainObject(b)) diffObject(a, b, [...path, key], BEHAVIOUR_SKIP, out);
    else if (!equal(a, b)) out.push({ path: [...path, key], value: b === undefined ? undefined : JSON.parse(JSON.stringify(b)) });
  }
}

/**
 * Computes the set of overrides required to transform a prefab structure into an instance structure.
 * @param {JsonSerializedData[]} prefabObjects The list of objects defining the prefab.
 * @param {JsonSerializedData[]} instanceObjects The list of objects defining the instance.
 * @param {(instanceId: string) => string | undefined} toPrefabId A function mapping an instance ID back to its prefab ID.
 * @param {string} rootInstanceId The ID of the root entity in the instance.
 * @param {{ ignoreTransformOf?: Set<string> }} options Configuration options, such as ignoring transform data for certain entities.
 * @returns {PrefabOverrideSet} The calculated set of overrides.
 */
export function computeOverrides(
  prefabObjects: JsonSerializedData[],
  instanceObjects: JsonSerializedData[],
  toPrefabId: (instanceId: string) => string | undefined,
  rootInstanceId: string,
  options: { ignoreTransformOf?: Set<string> } = {},
): PrefabOverrideSet {
  const result = emptyOverrides();
  const instById = new Map(instanceObjects.map((o) => [idOf(o)!, o]));
  const prefabIds = new Set(prefabObjects.map((o) => idOf(o)!));

  for (const base of prefabObjects) {
    const id = idOf(base)!;
    const target = toPrefabId(id) ?? id;
    const inst = instById.get(id);
    if (!inst) {
      result.removed.push(target);
      continue;
    }
    const changes: { path: string[]; value?: unknown }[] = [];
    const b = { ...base } as any;
    const i = { ...inst } as any;
    if (id === rootInstanceId && isPlainObject(b.transform) && isPlainObject(i.transform)) {
      b.transform = { ...b.transform, parent: undefined };
      i.transform = { ...i.transform, parent: undefined };
    }
    // Bones an Animator poses: their transforms change by themselves, they are not edits.
    if (options.ignoreTransformOf?.has(id)) {
      delete b.transform;
      delete i.transform;
    }
    diffObject(b, i, [], ENTITY_SKIP, changes);

    const baseBehaviours: any[] = base['behaviours'] ?? [];
    const instBehaviours: any[] = inst['behaviours'] ?? [];
    const instBehaviourById = new Map(instBehaviours.map((x) => [idOf(x), x]));
    const baseBehaviourIds = new Set(baseBehaviours.map((x) => idOf(x)));
    for (const bb of baseBehaviours) {
      const bid = idOf(bb)!;
      const pbid = toPrefabId(bid) ?? bid;
      const ib = instBehaviourById.get(bid);
      if (!ib) {
        result.removedBehaviours.push({ target, id: pbid });
        continue;
      }
      diffObject(bb, ib, ['behaviours', pbid], BEHAVIOUR_SKIP, changes);
    }
    for (const ib of instBehaviours) {
      if (!baseBehaviourIds.has(idOf(ib))) result.addedBehaviours.push({ target, behaviour: JSON.parse(JSON.stringify(ib)) });
    }
    for (const c of changes) result.changes.push({ target, ...c });
  }

  for (const inst of instanceObjects) {
    if (!prefabIds.has(idOf(inst)!)) result.added.push(JSON.parse(JSON.stringify(inst)));
  }
  return result;
}

/**
 * Sets a value within a nested object structure based on a provided path.
 * Special handling is included for modifying behaviours within the 'behaviours' array.
 * @param {any} obj The object to modify.
 * @param {string[]} path The path to the target key(s).
 * @param {unknown} value The value to set (or undefined to delete).
 * @param {(prefabId: string) => string} mapId A function to map prefab IDs to instance IDs.
 */
function setPath(obj: any, path: string[], value: unknown, mapId: (prefabId: string) => string): void {
  let node = obj;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (key === 'behaviours' && i === 0) {
      const bid = mapId(path[++i]);
      node = (node.behaviours ?? []).find((b: any) => idOf(b) === bid);
      if (!node) return;
      if (i === path.length - 1) return;
      continue;
    }
    if (!isPlainObject(node[key])) node[key] = {};
    node = node[key];
  }
  const last = path[path.length - 1];
  if (value === undefined) delete node[last];
  else node[last] = JSON.parse(JSON.stringify(value));
}

/**
 * Applies the computed overrides to the base prefab objects, transforming them into instance-specific objects.
 * @param {JsonSerializedData[]} objects The base prefab objects.
 * @param {PrefabOverrideSet | null | undefined} overrides The computed override set.
 * @param {(prefabId: string) => string} mapId A function mapping prefab IDs to instance IDs.
 * @returns {JsonSerializedData[]} The resulting list of instance-specific objects.
 */
export function applyOverrides(
  objects: JsonSerializedData[],
  overrides: PrefabOverrideSet | null | undefined,
  mapId: (prefabId: string) => string,
): JsonSerializedData[] {
  if (!overrides) return objects;
  const removed = new Set(overrides.removed.map(mapId));
  let out = objects.filter((o) => !removed.has(idOf(o)!)).map((o) => JSON.parse(JSON.stringify(o)));
  const byId = new Map(out.map((o) => [idOf(o)!, o]));

  for (const rb of overrides.removedBehaviours) {
    const entity = byId.get(mapId(rb.target));
    if (entity?.behaviours) entity.behaviours = entity.behaviours.filter((b: any) => idOf(b) !== mapId(rb.id));
  }
  for (const ab of overrides.addedBehaviours) {
    const entity = byId.get(mapId(ab.target));
    if (!entity) continue;
    entity.behaviours = [...(entity.behaviours ?? []).filter((b: any) => idOf(b) !== idOf(ab.behaviour)), JSON.parse(JSON.stringify(ab.behaviour))];
  }
  for (const change of overrides.changes) {
    const entity = byId.get(mapId(change.target));
    if (entity) setPath(entity, change.path, change.value, mapId);
  }

  const transforms = new Set(out.map((o) => idOf(o['transform'])).filter(Boolean));
  const rootTransform = idOf(out[0]?.['transform']);
  for (const added of overrides.added) {
    const copy = JSON.parse(JSON.stringify(added));
    if (byId.has(idOf(copy)!)) continue;
    if (copy.transform && copy.transform.parent && !transforms.has(copy.transform.parent) && rootTransform) {
      copy.transform.parent = rootTransform;
    }
    out = [...out, copy];
    if (idOf(copy.transform)) transforms.add(idOf(copy.transform));
  }
  return out;
}

/** A short, stable hash of a prefab's content (FNV-1a), to notice that a prefab changed. */
export function prefabContentHash(objects: JsonSerializedData[]): string {
  const text = JSON.stringify(objects);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}