import { SceneEntity } from '../entities/entity';
import { Scene } from '../entities/scene';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { PrefabOverrideSet, PrefabOverrides } from './prefab-overrides';
import { PrefabData, RefreshPrefabOptions, Prefabs } from './prefab';
import { PrefabIdMatch } from './prefab-id-match';

/** The instances of prefabs in a scene: what they change, and bringing them up to date. */
export class PrefabInstances {
  /**
   * Checks if an entity is the root of a linked prefab instance.
   * @param entity The entity to check.
   * @returns True if the entity is a linked prefab instance root, false otherwise.
   */
  static is(entity: SceneEntity | null | undefined): boolean {
    return !!entity?.prefabUri && Object.keys(entity.prefabIds ?? {}).length > 0;
  }

  /**
   * Finds the root entity of the prefab instance that an entity belongs to,
   * traversing up the hierarchy.
   * @param entity The entity to check.
   * @returns The root SceneEntity of the instance, or null if none is found.
   */
  static rootOf(entity: SceneEntity | null | undefined): SceneEntity | null {
    for (let e: SceneEntity | null | undefined = entity; e; e = e.transform.parent?.parentEntity) {
      if (PrefabInstances.is(e)) return e;
    }
    return null;
  }

  /**
   * Calculates the overrides applied to an instance relative to its original prefab data.
   * @param root The root entity of the instance in the scene.
   * @param data The original PrefabData.
   * @returns A PrefabOverrideSet detailing the differences between the instance and the prefab.
   */
  static overrides(root: SceneEntity, data: PrefabData): PrefabOverrideSet {
    const back = new Map(Object.entries(root.prefabIds).map(([p, i]) => [i, p]));
    const instance: JsonSerializedData[] = JSON.parse(JSON.stringify(Prefabs.subtree(root).map((e) => e.toJsonObject())));
    return PrefabOverrides.compute(PrefabInstances.prefabInInstanceIds(data, root), instance, (id) => back.get(id), root.uuid, {
      ignoreTransformOf: PrefabInstances.animatedBones(instance),
    });
  }

  /**
   * Stores the current instance changes onto the root entity before saving the scene.
   * This allows the instance to retain its modifications even if the original prefab is updated later.
   * @param root The root entity of the instance.
   * @param data The original PrefabData.
   * @returns The calculated PrefabOverrideSet.
   */
  static updateOverrides(root: SceneEntity, data: PrefabData): PrefabOverrideSet {
    const overrides = PrefabInstances.overrides(root, data);
    root.prefabOverrides = overrides;
    return overrides;
  }

  /**
   * Rebuilds a linked instance from a newer prefab data structure. It preserves the
   * instance's position, its ID mapping, and its accumulated overrides.
   * @param gl The WebGL2 rendering context.
   * @param scene The scene where the instance resides.
   * @param root The root entity of the instance to refresh.
   * @param data The new PrefabData.
   * @param options Configuration options for the refresh process.
   * @returns A promise resolving to an object containing the new root entity and all entities.
   */
  static async refresh(
    gl: WebGL2RenderingContext,
    scene: Scene,
    root: SceneEntity,
    data: PrefabData,
    options: RefreshPrefabOptions = {},
  ): Promise<{ root: SceneEntity; entities: SceneEntity[] }> {
    let overrides = options.previous ? PrefabInstances.overrides(root, options.previous) : root.prefabOverrides;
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
    const old = Prefabs.subtree(root);
    const index = scene.objects.indexOf(root);
    const result = await Prefabs.instantiate(gl, scene, data, {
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
   * Iterates over all linked prefab instances in a scene and rebuilds any whose
   * underlying prefab has changed since the instance was created.
   * @param gl The WebGL2 rendering context.
   * @param scene The scene to check for updates.
   * @param loadPrefab A function that resolves to the PrefabData for a given URI, or null if not found.
   * @returns A promise resolving to an array of roots that were rebuilt.
   */
  static async refreshAll(
    gl: WebGL2RenderingContext,
    scene: Scene,
    loadPrefab: (uri: string) => Promise<PrefabData | null>,
  ): Promise<SceneEntity[]> {
    const outer = scene.objects.filter((e) => PrefabInstances.is(e) && !PrefabInstances.rootOf(e.transform.parent?.parentEntity ?? null));
    const cache = new Map<string, Promise<PrefabData | null>>();
    const rebuilt: SceneEntity[] = [];
    for (const root of outer) {
      if (!cache.has(root.prefabUri)) cache.set(root.prefabUri, loadPrefab(root.prefabUri).catch(() => null));
      const data = await cache.get(root.prefabUri)!;
      if (!data || !Prefabs.isData(data) || PrefabOverrides.contentHash(data.objects) === root.prefabHash) continue;
      PrefabInstances.rekey(root, data);
      rebuilt.push((await PrefabInstances.refresh(gl, scene, root, data)).root);
    }
    return rebuilt;
  }

  /**
   * Points an instance at the ids of a prefab made again with new ids (a model imported again
   * before prefabs kept their ids): each prefab id the new prefab lacks is matched by the place
   * of its object in the instance (names down from the root, behaviours by class and order), so
   * the instance's overrides still find their objects.
   * @param root The root entity of the instance.
   * @param data The new prefab.
   * @returns How many ids were matched again.
   */
  static rekey(root: SceneEntity, data: PrefabData): number {
    const next = PrefabIdMatch.places(data.objects, data.root);
    const stale = Object.keys(root.prefabIds).filter((id) => !next.has(id));
    if (!stale.length) return 0;
    const instance: JsonSerializedData[] = Prefabs.subtree(root).map((e) => e.toJsonObject());
    const byPlace = PrefabIdMatch.match(PrefabIdMatch.places(instance, root.uuid), next);
    const ids = new Map<string, string>();
    for (const old of stale) {
      const found = byPlace.get(root.prefabIds[old]);
      if (found) ids.set(old, found);
    }
    if (!ids.size) return 0;
    root.prefabIds = Object.fromEntries(Object.entries(root.prefabIds).map(([p, i]) => [ids.get(p) ?? p, i]));
    if (root.prefabOverrides) root.prefabOverrides = PrefabIdMatch.remapOverrides(root.prefabOverrides, ids);
    return ids.size;
  }

  /**
   * Maps the prefab's original object IDs to the IDs used within a specific scene instance.
   * @param data The original PrefabData.
   * @param root The root entity of the instance.
   * @returns An array of JsonSerializedData objects with IDs remapped to the instance's ID space.
   */
  static prefabInInstanceIds(data: PrefabData, root: SceneEntity): JsonSerializedData[] {
    return Prefabs.remapIds(data.objects, (id) => root.prefabIds[id] ?? id).objects;
  }

  /**
   * Identifies the UUIDs of bones used by Animator behaviours within a set of prefab objects.
   * @param objects The prefab objects.
   * @returns A Set of UUIDs corresponding to animated bones.
   */
  private static animatedBones(objects: JsonSerializedData[]): Set<string> {
    const behaviours = objects.flatMap((o) => (o['behaviours'] ?? []) as any[]);
    const animated = behaviours.some((b) => (b.className ?? b.type) === 'Animator' && Array.isArray(b.clipUris) && b.clipUris.length);
    if (!animated) return new Set();
    return new Set(behaviours.flatMap((b) => (Array.isArray(b.boneIds) ? b.boneIds : [])));
  }
}
