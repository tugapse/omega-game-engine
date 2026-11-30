import { JsonSerializedData } from '../interfaces/json-serialized-data';

/**
 * What a linked prefab instance changes from its prefab. Entities and
 * behaviours are named by their **prefab** ids (stable when the prefab is
 * edited); values are in the instance's id space (a reference to another
 * entity of the instance holds that entity's instance id).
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

export function emptyOverrides(): PrefabOverrideSet {
  return { changes: [], added: [], addedBehaviours: [], removed: [], removedBehaviours: [] };
}

export function overrideCount(o: PrefabOverrideSet | null | undefined): number {
  if (!o) return 0;
  return o.changes.length + o.added.length + o.addedBehaviours.length + o.removed.length + o.removedBehaviours.length;
}

/** Keys that are identity or link data, never overrides. */
const ENTITY_SKIP = new Set(['uuid', '_uuid', 'behaviours', 'prefabUri', 'prefabIds', 'prefabOverrides', 'prefabHash']);
const BEHAVIOUR_SKIP = new Set(['uuid', '_uuid']);

export function idOf(json: any): string | undefined {
  return typeof json?.uuid === 'string' ? json.uuid : typeof json?._uuid === 'string' ? json._uuid : undefined;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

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

/** Leaf differences between two JSON objects (arrays compare as a whole). */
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
 * The overrides of an instance: `prefabObjects` are the prefab's objects
 * already remapped to the instance's ids (so references compare equal),
 * `instanceObjects` the instance subtree's JSON (root first), `toPrefabId`
 * maps an instance id back to its prefab id. The root's parent is not an
 * override (where the instance sits is the scene's business).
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
 * Applies overrides to a prefab's objects that are already remapped to the
 * instance's ids (`mapId` gives the instance id of a prefab id). Overrides
 * whose entity or behaviour is gone from the prefab are dropped. Added
 * entities whose parent is gone are put under `rootId`'s transform.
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
