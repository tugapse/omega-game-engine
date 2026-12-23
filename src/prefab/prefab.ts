import { v4 as uuidv4 } from 'uuid';
import { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import { Transform } from '../core/transform';
import { Resources } from '../core/resources/resources';
import { SceneEntity } from '../entities/entity';
import { Scene } from '../entities/scene';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { SceneManager } from '../managers/scene-manager';
import { InstantiateModelOptions, ModelColliderKind, ModelInstantiator } from '../model/model-instantiator';
import { PrefabOverrideSet, PrefabOverrides } from './prefab-overrides';

/** @constant {number} PREFAB_VERSION - The current version of the prefab data structure. */
export const PREFAB_VERSION = 1;

/**
 * Where a prefab made from a model came from, and how it was imported.
 * @interface PrefabSource
 */
export interface PrefabSource {
  /** The model file (`asset://<id>`). */
  model: string;
  /** The model file's content hash when it was imported (to notice a replaced model). */
  sha256?: string;
  /** The import settings used, so a re-import can repeat them. */
  settings?: PrefabImportSettings;
}

/**
 * Import settings used when creating a prefab from a model.
 * @interface PrefabImportSettings
 */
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
 * @interface PrefabData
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

/** Makes prefabs from entities, instances and models, and entities from prefabs. */
export class Prefabs {
  /**
   * Checks if a given value conforms to the PrefabData structure.
   * @param value The value to check.
   * @returns True if the value is PrefabData, false otherwise.
   */
  static isData(value: unknown): value is PrefabData {
    const v = value as PrefabData | null;
    return !!v && v.type === 'Prefab' && Array.isArray(v.objects) && typeof v.root === 'string';
  }

  /**
   * Traverses an entity and all its descendants to collect all entities, excluding
   * transient or destroyed ones.
   * @param root The root entity of the subtree to traverse.
   * @returns An array of SceneEntity objects in depth-first order (parent before children).
   */
  static subtree(root: SceneEntity): SceneEntity[] {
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
   * @param root The root entity to convert into a prefab.
   * @param options Configuration options, including name and source information.
   * @returns The resulting PrefabData structure.
   */
  static fromEntity(root: SceneEntity, options: { name?: string; source?: PrefabSource } = {}): PrefabData {
    const entities = Prefabs.subtree(root);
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
      textureMaps: JSON.parse(JSON.stringify(Scene.textureMapsOf(renderers))),
      ...(options.source ? { source: options.source } : {}),
    };
  }

  /**
   * Converts an instance in the scene back into a prefab asset. This process
   * merges the instance's modifications (overrides) into the original prefab data.
   * @param root The root entity of the instance.
   * @param data The original PrefabData the instance was based on.
   * @returns A new PrefabData object incorporating the instance's changes.
   */
  static fromInstance(root: SceneEntity, data: PrefabData): PrefabData {
    const saved = Prefabs.fromEntity(root, { name: data.name, source: data.source });
    const back = new Map(Object.entries(root.prefabIds).map(([p, i]) => [i, p]));
    const { objects } = Prefabs.remapIds(saved.objects, (id) => back.get(id) ?? id);
    const prefabRoot = data.objects.find((o) => PrefabOverrides.idOf(o) === data.root);
    if (objects[0] && prefabRoot?.['transform']) {
      objects[0]['transform'] = { ...objects[0]['transform'], ...Prefabs.pick(prefabRoot['transform'], ['position', 'rotation', 'scale']), parent: undefined };
    }
    return { ...saved, root: back.get(root.uuid) ?? data.root, objects };
  }

  /**
   * Imports a model file as a prefab: the same entities `ModelInstantiator.instantiate`
   * would place (renderers pointing at the model's meshes, materials with
   * their textures, an Animator for the clips), saved as prefab data, with a
   * report of what was imported and what was missing.
   * @param gl The WebGL2 rendering context.
   * @param modelUri The URI of the model file to import.
   * @param options Options for import, including scale, colliders, and texture overrides.
   * @returns A promise resolving to a ModelPrefabResult containing the prefab data and import statistics.
   */
  static async fromModel(
    gl: WebGL2RenderingContext,
    modelUri: string,
    options: Omit<InstantiateModelOptions, 'scene'> & { sha256?: string; textureMap?: { [path: string]: string } } = {},
  ): Promise<ModelPrefabResult> {
    const { sha256, textureMap, ...modelOptions } = options;
    const resolveImage: InstantiateModelOptions['resolveImage'] = (path, image) => textureMap?.[path] ?? options.resolveImage?.(path, image);
    const result = await ModelInstantiator.instantiate(gl, modelUri, { ...modelOptions, resolveImage });
    const settings: PrefabImportSettings = {};
    if (options.scale !== undefined && options.scale !== 1) settings.scale = options.scale;
    if (options.collider && options.collider !== 'none') settings.collider = options.collider;
    if (textureMap && Object.keys(textureMap).length) settings.textureMap = { ...textureMap };
    const prefab = Prefabs.fromEntity(result.root, {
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

  /**
   * Places a copy of a prefab in a scene: loads its textures, builds its
   * entities with fresh ids and adds them. Returns the new root and every
   * entity (root first).
   * @param gl The WebGL2 rendering context.
   * @param scene The scene where the prefab will be instantiated.
   * @param data The PrefabData to instantiate.
   * @param options Configuration options for instantiation.
   * @returns A promise resolving to an object containing the new root entity and all instantiated entities.
   */
  static async instantiate(
    gl: WebGL2RenderingContext,
    scene: Scene,
    data: PrefabData,
    options: InstantiatePrefabOptions = {},
  ): Promise<{ root: SceneEntity; entities: SceneEntity[] }> {
    if (!Prefabs.isData(data)) throw new Error('Not a prefab.');
    const reuse = options.ids ?? {};
    const remapped = options.keepIds
      ? { objects: JSON.parse(JSON.stringify(data.objects)) as JsonSerializedData[], ids: new Map(Prefabs.ownIds(data.objects).map((id) => [id, id])) }
      : Prefabs.remapIds(data.objects, (id) => reuse[id] ?? uuidv4());
    const ids = remapped.ids;
    const objects = PrefabOverrides.apply(remapped.objects, options.overrides, (id) => ids.get(id) ?? id);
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
      root.prefabHash = PrefabOverrides.contentHash(data.objects);
    }
    root.transform.setParent(options.parent ?? null);

    // Root first, then the rest in the prefab's order.
    const ordered = [root, ...entities.filter((e) => e !== root)];
    for (const entity of ordered) scene.addEntity(entity);
    return { root, entities: ordered };
  }

  /** The prefabs `spawn` has read, for each scene: a new scene (a new Play) reads them again. */
  private static readonly spawned = new WeakMap<Scene, Map<string, Promise<PrefabData>>>();

  /**
   * Puts a copy of a prefab in a scene while the game runs, from its address
   * (`asset://<id>`). The prefab is read once per scene; later copies start
   * from memory.
   * @param scene The scene to add it to.
   * @param uri The prefab's address.
   * @param options Its name, position (local, after placing) and parent.
   * @returns The copy's root entity.
   */
  static async spawn(scene: Scene, uri: string, options: SpawnPrefabOptions = {}): Promise<SceneEntity> {
    const gl = scene.glContext ?? Resources.for().gl;
    if (!gl) throw new Error('The scene has no WebGL context to place a prefab with.');
    const data = await Prefabs.preload(scene, uri);
    const parent = options.parent instanceof SceneEntity ? options.parent.transform : options.parent;
    const { root } = await Prefabs.instantiate(gl, scene, data, { name: options.name, prefabUri: uri, parent });
    if (options.position) root.transform.setLocalPosition(...options.position);
    return root;
  }

  /**
   * Reads a prefab for `spawn` ahead of time, so the first copy comes at once.
   * @param scene The scene the copies will go in.
   * @param uri The prefab's address.
   */
  static preload(scene: Scene, uri: string): Promise<PrefabData> {
    let read = Prefabs.spawned.get(scene);
    if (!read) Prefabs.spawned.set(scene, (read = new Map()));
    let data = read.get(uri);
    if (!data) {
      data = Resources.for().getLoader().loadText(uri).then((text) => JSON.parse(text) as PrefabData);
      // A failed read is tried again next time.
      data.catch(() => read!.delete(uri));
      read.set(uri, data);
    }
    return data;
  }

  /**
   * Creates a deep copy of prefab objects, remapping every entity, transform, and
   * behaviour ID to a new unique ID. This ensures that two instances of the same
   * prefab do not share internal IDs.
   * @param objects The original prefab objects.
   * @param newId A function that maps an old ID string to a new ID string. Defaults to generating a fresh UUID.
   * @returns An object containing the remapped objects and a map of old-to-new IDs.
   */
  static remapIds(
    objects: JsonSerializedData[],
    newId: (oldId: string) => string = () => uuidv4(),
  ): { objects: JsonSerializedData[]; ids: Map<string, string> } {
    const ids = new Map(Prefabs.ownIds(objects).map((id) => [id, newId(id)]));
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

  /**
   * Collects all unique identifiers (UUIDs) from entities, transforms, and behaviours
   * within a set of prefab objects.
   * @param objects An array of JsonSerializedData representing the prefab objects.
   * @returns An array of unique IDs found.
   */
  private static ownIds(objects: JsonSerializedData[]): string[] {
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
   * Helper function to pick specific properties from an object.
   * @param obj The source object.
   * @param keys An array of keys to extract.
   * @returns A new object containing only the specified keys and their values.
   */
  private static pick(obj: any, keys: string[]): any {
    const out: any = {};
    for (const k of keys) if (obj?.[k] !== undefined) out[k] = obj[k];
    return out;
  }
}

/**
 * Options for instantiating a prefab into a scene.
 * @interface InstantiatePrefabOptions
 */
export interface SpawnPrefabOptions {
  /** Name of the copy's root (default: the prefab's). */
  name?: string;
  /** Where to put the root, in its parent's space. */
  position?: [number, number, number];
  /** The root's parent (default: none, at the top of the scene). */
  parent?: SceneEntity | Transform | null;
}

/**
 * @interface InstantiatePrefabOptions
 */
export interface InstantiatePrefabOptions {
  /** The new root's parent (default: none, at the top of the scene). */
  parent?: Transform | null;
  /** Name of the new root (default: the prefab's root name). */
  name?: string;
  /**
   * Saved on the new root as `prefabUri`, e.g. `asset://<prefab id>`. With
   * it the copy is a **linked instance**: the root also keeps the id map
   * (`prefabIds`) and the prefab's hash, so it can be rebuilt when the
   * prefab changes (`PrefabInstances.refresh`).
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
 * Options for refreshing a linked prefab instance.
 * @interface RefreshPrefabOptions
 */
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
 * Result structure when importing a model file into a prefab.
 * @interface ModelPrefabResult
 */
export interface ModelPrefabResult {
  prefab: PrefabData;
  /** Separate texture files (COLLADA) that could not be found. */
  missingTextures: string[];
  meshCount: number;
  materialCount: number;
  clipCount: number;
}

