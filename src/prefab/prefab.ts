import { v4 as uuidv4 } from 'uuid';
import { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import { Transform } from '../core/transform';
import { SceneEntity } from '../entities/entity';
import { Scene, textureMapsOf } from '../entities/scene';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { SceneManager } from '../managers/scene-manager';
import { InstantiateModelOptions, instantiateModel, ModelColliderKind } from '../model/model-instantiator';
import { applyOverrides, computeOverrides, idOf, PrefabOverrideSet, prefabContentHash } from './prefab-overrides';

export const PREFAB_VERSION = 1;

/** Where a prefab made from a model came from, and how it was imported. */
export interface PrefabSource {
  /** The model file (`asset://<id>`). */
  model: string;
  /** The model file's content hash when it was imported (to notice a replaced model). */
  sha256?: string;
  /** The import settings used, so a re-import can repeat them. */
  settings?: PrefabImportSettings;
}

export interface PrefabImportSettings {
  scale?: number;
  collider?: ModelColliderKind;
  /** Separate texture files (COLLADA path → texture URI) the user pointed at by hand. */
  textureMap?: { [path: string]: string };
}

/**
 * A prefab file: a tree of entities saved on its own, placed in scenes as
 * many times as needed. Same entity JSON as a scene's `objects`; meshes stay
 * in their model files (renderers keep only `meshUri`).
 */
export interface PrefabData {
  type: 'Prefab';
  version: number;
  name: string;
  /** Uuid of the root entity (the one without a parent in `objects`). */
  root: string;
  objects: JsonSerializedData[];
  /** Textures to load before the entities are built, as in a scene. */
  textureMaps: { [key: string]: JsonSerializedData };
  source?: PrefabSource;
}

export function isPrefabData(value: unknown): value is PrefabData {
  const v = value as PrefabData | null;
  return !!v && v.type === 'Prefab' && Array.isArray(v.objects) && typeof v.root === 'string';
}

/** The entity and everything under it, parents before children; transient and destroyed (deleted) entities are left out. */
export function entitySubtree(root: SceneEntity): SceneEntity[] {
  const out: SceneEntity[] = [];
  const walk = (entity: SceneEntity) => {
    if (entity.transient || (entity as unknown as { destroyed: boolean }).destroyed) return;
    out.push(entity);
    for (const child of entity.transform.children) if (child.parentEntity) walk(child.parentEntity);
  };
  walk(root);
  return out;
}

/**
 * Saves an entity and its children as a prefab. The root is saved without
 * its parent and without its own `prefabUri` (an instance's link is not part
 * of the prefab).
 */
export function prefabFromEntity(root: SceneEntity, options: { name?: string; source?: PrefabSource } = {}): PrefabData {
  const entities = entitySubtree(root);
  const objects = entities.map((e) => e.toJsonObject());
  const rootJson = objects[0];
  if (rootJson['transform']) rootJson['transform'] = { ...rootJson['transform'], parent: undefined };
  rootJson['prefabUri'] = '';
  rootJson['prefabHash'] = '';
  delete rootJson['prefabIds'];
  delete rootJson['prefabOverrides'];
  const renderers = entities.flatMap((e) => e.getBehaviours(RendererBehaviour) as RendererBehaviour[]);
  return {
    type: 'Prefab',
    version: PREFAB_VERSION,
    name: options.name ?? root.name,
    root: root.uuid,
    objects: JSON.parse(JSON.stringify(objects)),
    textureMaps: JSON.parse(JSON.stringify(textureMapsOf(renderers))),
    ...(options.source ? { source: options.source } : {}),
  };
}

/** Ids of the entities, their transforms and their behaviours in prefab objects. */
function ownIds(objects: JsonSerializedData[]): string[] {
  const ids: string[] = [];
  const add = (o: any) => {
    if (!o || typeof o !== 'object') return;
    if (typeof o.uuid === 'string') ids.push(o.uuid);
    if (typeof o._uuid === 'string') ids.push(o._uuid);
  };
  for (const object of objects) {
    add(object);
    add(object['transform']);
    for (const behaviour of object['behaviours'] ?? []) add(behaviour);
  }
  return [...new Set(ids)];
}

/**
 * A copy of prefab objects where every entity, transform and behaviour gets
 * a new uuid, and every reference to one of them (a transform's parent, a
 * skinned mesh's boneIds, any field holding such an id) follows. Two
 * instances of a prefab therefore share no ids and never point at each other.
 */
export function remapPrefabIds(
  objects: JsonSerializedData[],
  newId: (oldId: string) => string = () => uuidv4(),
): { objects: JsonSerializedData[]; ids: Map<string, string> } {
  const ids = new Map(ownIds(objects).map((id) => [id, newId(id)]));
  const copy = (value: any): any => {
    if (typeof value === 'string') return ids.get(value) ?? value;
    if (Array.isArray(value)) return value.map(copy);
    if (value && typeof value === 'object') {
      const out: any = {};
      for (const [k, v] of Object.entries(value)) out[k] = copy(v);
      return out;
    }
    return value;
  };
  return { objects: objects.map(copy), ids };
}

export interface InstantiatePrefabOptions {
  /** The new root's parent (default: none, at the top of the scene). */
  parent?: Transform | null;
  /** Name of the new root (default: the prefab's root name). */
  name?: string;
  /**
   * Saved on the new root as `prefabUri`, e.g. `asset://<prefab id>`. With
   * it the copy is a **linked instance**: the root also keeps the id map
   * (`prefabIds`) and the prefab's hash, so it can be rebuilt when the
   * prefab changes (`refreshPrefabInstance`).
   */
  prefabUri?: string;
  /** Keep the prefab's own ids (editing the prefab itself; never for copies in a scene). */
  keepIds?: boolean;
  /** Ids to reuse: prefab id → instance id (rebuilding an instance). New prefab ids get fresh ones. */
  ids?: { [prefabId: string]: string };
  /** Changes to apply on top of the prefab (rebuilding an instance). */
  overrides?: PrefabOverrideSet | null;
}

/**
 * Places a copy of a prefab in a scene: loads its textures, builds its
 * entities with fresh ids and adds them. Returns the new root and every
 * entity (root first).
 */
export async function instantiatePrefab(
  gl: WebGL2RenderingContext,
  scene: Scene,
  data: PrefabData,
  options: InstantiatePrefabOptions = {},
): Promise<{ root: SceneEntity; entities: SceneEntity[] }> {
  if (!isPrefabData(data)) throw new Error('Not a prefab.');
  const reuse = options.ids ?? {};
  const remapped = options.keepIds
    ? { objects: JSON.parse(JSON.stringify(data.objects)) as JsonSerializedData[], ids: new Map(ownIds(data.objects).map((id) => [id, id])) }
    : remapPrefabIds(data.objects, (id) => reuse[id] ?? uuidv4());
  const ids = remapped.ids;
  const objects = applyOverrides(remapped.objects, options.overrides, (id) => ids.get(id) ?? id);
  const rootId = ids.get(data.root) ?? data.root;

  await SceneManager.instaciateAndLoadSceneTextures(data.textureMaps, gl, scene);
  const entities: SceneEntity[] = SceneManager.instaciateSceneObjects(scene, objects as any, {}, gl);

  const root = entities.find((e) => e.uuid === rootId) ?? entities[0];
  if (!root) throw new Error('The prefab has no entities.');
  if (options.name) root.name = options.name;
  root.prefabUri = options.prefabUri ?? '';
  if (root.prefabUri) {
    root.prefabIds = Object.fromEntries(ids);
    root.prefabOverrides = options.overrides ?? null;
    root.prefabHash = prefabContentHash(data.objects);
  }
  root.transform.setParent(options.parent ?? null);

  // Root first, then the rest in the prefab's order.
  const ordered = [root, ...entities.filter((e) => e !== root)];
  for (const entity of ordered) scene.addEntity(entity);
  return { root, entities: ordered };
}

/** True for the root of a linked prefab instance. */
export function isPrefabInstance(entity: SceneEntity | null | undefined): boolean {
  return !!entity?.prefabUri && Object.keys(entity.prefabIds ?? {}).length > 0;
}

/** The linked prefab instance an entity belongs to (itself or the nearest ancestor that is one), or null. */
export function prefabInstanceRoot(entity: SceneEntity | null | undefined): SceneEntity | null {
  for (let e: SceneEntity | null | undefined = entity; e; e = e.transform.parent?.parentEntity) {
    if (isPrefabInstance(e)) return e;
  }
  return null;
}

/** The prefab's objects in the instance's id space. */
function prefabInInstanceIds(data: PrefabData, root: SceneEntity): JsonSerializedData[] {
  return remapPrefabIds(data.objects, (id) => root.prefabIds[id] ?? id).objects;
}

/** What an instance changes from `data` (the prefab it was built from). */
export function instanceOverrides(root: SceneEntity, data: PrefabData): PrefabOverrideSet {
  const back = new Map(Object.entries(root.prefabIds).map(([p, i]) => [i, p]));
  const instance: JsonSerializedData[] = JSON.parse(JSON.stringify(entitySubtree(root).map((e) => e.toJsonObject())));
  return computeOverrides(prefabInInstanceIds(data, root), instance, (id) => back.get(id), root.uuid, {
    ignoreTransformOf: animatedBones(instance),
  });
}

/** Entities that skinned meshes use as bones, when an Animator with clips poses them. */
function animatedBones(objects: JsonSerializedData[]): Set<string> {
  const behaviours = objects.flatMap((o) => (o['behaviours'] ?? []) as any[]);
  const animated = behaviours.some((b) => (b.className ?? b.type) === 'Animator' && Array.isArray(b.clipUris) && b.clipUris.length);
  if (!animated) return new Set();
  return new Set(behaviours.flatMap((b) => (Array.isArray(b.boneIds) ? b.boneIds : [])));
}

/**
 * Stores on the root what the instance changes from `data`, before the
 * scene is saved: when the prefab changes later, those changes are kept.
 */
export function updateInstanceOverrides(root: SceneEntity, data: PrefabData): PrefabOverrideSet {
  const overrides = instanceOverrides(root, data);
  root.prefabOverrides = overrides;
  return overrides;
}

export interface RefreshPrefabOptions {
  /**
   * The prefab the instance was built from: its overrides are worked out
   * against it (the instance may have been edited since it was saved).
   * Without it, the overrides stored on the root are used.
   */
  previous?: PrefabData;
  /** 'all' (default) keeps every override; 'rootTransform' keeps only where the instance is (revert). */
  keep?: 'all' | 'rootTransform';
}

/**
 * Rebuilds a linked instance from `data` (a newer prefab), keeping its ids,
 * its place in the scene and its overrides. The old entities are removed;
 * returns the new root (and every entity, root first).
 */
export async function refreshPrefabInstance(
  gl: WebGL2RenderingContext,
  scene: Scene,
  root: SceneEntity,
  data: PrefabData,
  options: RefreshPrefabOptions = {},
): Promise<{ root: SceneEntity; entities: SceneEntity[] }> {
  let overrides = options.previous ? instanceOverrides(root, options.previous) : root.prefabOverrides;
  if (options.keep === 'rootTransform') {
    overrides = {
      changes: (overrides?.changes ?? []).filter((c) => c.target === data.root && c.path[0] === 'transform'),
      added: [],
      addedBehaviours: [],
      removed: [],
      removedBehaviours: [],
    };
  }
  const parent = root.transform.parent;
  const old = entitySubtree(root);
  const index = scene.objects.indexOf(root);
  const result = await instantiatePrefab(gl, scene, data, {
    prefabUri: root.prefabUri,
    ids: root.prefabIds,
    overrides,
    parent,
  });
  // The new entities reuse the old ids: take the old ones out of the scene.
  for (const entity of old) scene.removeEntity(entity);
  // Keep the instance where it was in the scene's order.
  if (index >= 0) {
    const objects = scene.objects as SceneEntity[];
    objects.splice(objects.indexOf(result.root), 1);
    objects.splice(Math.min(index, objects.length), 0, result.root);
  }
  // Only ids that still exist are kept in the map.
  const live = new Set(result.entities.flatMap((e) => [e.uuid, e.transform.uuid, ...e.behaviours.map((b) => b.uuid)]));
  result.root.prefabIds = Object.fromEntries(Object.entries(result.root.prefabIds).filter(([, v]) => live.has(v)));
  return result;
}

/**
 * Brings every linked instance of a scene up to date: those whose prefab
 * changed since they were built are rebuilt (keeping their overrides).
 * Instances inside another instance follow their outer one. `loadPrefab`
 * returns a prefab by URI (null when it is gone: the instance stays as it
 * is). Returns the roots that were rebuilt.
 */
export async function refreshPrefabInstances(
  gl: WebGL2RenderingContext,
  scene: Scene,
  loadPrefab: (uri: string) => Promise<PrefabData | null>,
): Promise<SceneEntity[]> {
  const outer = scene.objects.filter((e) => isPrefabInstance(e) && !prefabInstanceRoot(e.transform.parent?.parentEntity ?? null));
  const cache = new Map<string, Promise<PrefabData | null>>();
  const rebuilt: SceneEntity[] = [];
  for (const root of outer) {
    if (!cache.has(root.prefabUri)) cache.set(root.prefabUri, loadPrefab(root.prefabUri).catch(() => null));
    const data = await cache.get(root.prefabUri)!;
    if (!data || !isPrefabData(data) || prefabContentHash(data.objects) === root.prefabHash) continue;
    rebuilt.push((await refreshPrefabInstance(gl, scene, root, data)).root);
  }
  return rebuilt;
}

/**
 * The prefab with an instance's changes applied ("Apply to prefab"): the
 * instance's entities saved with the prefab's ids (new entities keep
 * theirs), the prefab root's own transform and the prefab's source kept.
 */
export function prefabFromInstance(root: SceneEntity, data: PrefabData): PrefabData {
  const saved = prefabFromEntity(root, { name: data.name, source: data.source });
  const back = new Map(Object.entries(root.prefabIds).map(([p, i]) => [i, p]));
  const { objects } = remapPrefabIds(saved.objects, (id) => back.get(id) ?? id);
  const prefabRoot = data.objects.find((o) => idOf(o) === data.root);
  if (objects[0] && prefabRoot?.['transform']) {
    objects[0]['transform'] = { ...objects[0]['transform'], ...pick(prefabRoot['transform'], ['position', 'rotation', 'scale']), parent: undefined };
  }
  return { ...saved, root: back.get(root.uuid) ?? data.root, objects };
}

function pick(obj: any, keys: string[]): any {
  const out: any = {};
  for (const k of keys) if (obj?.[k] !== undefined) out[k] = obj[k];
  return out;
}

export interface ModelPrefabResult {
  prefab: PrefabData;
  /** Separate texture files (COLLADA) that could not be found. */
  missingTextures: string[];
  meshCount: number;
  materialCount: number;
  clipCount: number;
}

/**
 * Imports a model file as a prefab: the same entities `instantiateModel`
 * would place (renderers pointing at the model's meshes, materials with
 * their textures, an Animator for the clips), saved as prefab data, with a
 * report of what was imported and what was missing.
 */
export async function modelToPrefab(
  gl: WebGL2RenderingContext,
  modelUri: string,
  options: Omit<InstantiateModelOptions, 'scene'> & { sha256?: string; textureMap?: { [path: string]: string } } = {},
): Promise<ModelPrefabResult> {
  const { sha256, textureMap, ...modelOptions } = options;
  const resolveImage: InstantiateModelOptions['resolveImage'] = (path, image) => textureMap?.[path] ?? options.resolveImage?.(path, image);
  const result = await instantiateModel(gl, modelUri, { ...modelOptions, resolveImage });
  const settings: PrefabImportSettings = {};
  if (options.scale !== undefined && options.scale !== 1) settings.scale = options.scale;
  if (options.collider && options.collider !== 'none') settings.collider = options.collider;
  if (textureMap && Object.keys(textureMap).length) settings.textureMap = { ...textureMap };
  const prefab = prefabFromEntity(result.root, {
    source: { model: modelUri, ...(sha256 ? { sha256 } : {}), ...(Object.keys(settings).length ? { settings } : {}) },
  });
  return {
    prefab,
    missingTextures: result.missingTextures,
    meshCount: result.meshCount,
    materialCount: result.materialCount,
    clipCount: result.clipCount,
  };
}
