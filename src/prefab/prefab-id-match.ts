import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { PrefabOverrideSet } from './prefab-overrides';
import { PrefabData, Prefabs } from './prefab';

/**
 * Finds the same objects in two sets of entity JSON by their place, not their ids: an entity
 * by the names on its way down from the root, its transform with it, and a behaviour by its
 * entity, class and order. A model imported again gives new ids to everything it makes;
 * matching by place keeps an instance's overrides on the objects they were made on.
 */
export class PrefabIdMatch {
  /**
   * The place of each own id of `objects` (entities, transforms, behaviours).
   * @param objects Entity JSON, parents before or after children.
   * @param root The id of the root entity, whose name is left out of the places (a prefab may be renamed).
   * @returns Id → place.
   */
  static places(objects: JsonSerializedData[], root: string): Map<string, string> {
    const byTransform = new Map<string, JsonSerializedData>();
    for (const o of objects) if (o['transform']?.uuid) byTransform.set(o['transform'].uuid, o);
    const paths = new Map<JsonSerializedData, string>();
    const pathOf = (o: JsonSerializedData, depth = 0): string => {
      const known = paths.get(o);
      if (known !== undefined) return known;
      const parent = byTransform.get(o['transform']?.parent);
      let path: string;
      if (PrefabIdMatch.idOf(o) === root || !parent || depth > 1000) path = '';
      else path = `${pathOf(parent, depth + 1)}/${o['name'] ?? ''}`;
      paths.set(o, path);
      return path;
    };
    const places = new Map<string, string>();
    const seen = new Map<string, number>();
    for (const o of objects) {
      // Siblings with the same name are told apart by their order.
      const base = pathOf(o);
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      const place = n ? `${base}[${n}]` : base;
      const id = PrefabIdMatch.idOf(o);
      if (id) places.set(id, `e:${place}`);
      if (o['transform']?.uuid) places.set(o['transform'].uuid, `t:${place}`);
      const classes = new Map<string, number>();
      for (const b of o['behaviours'] ?? []) {
        const kind = b?.className ?? b?.type ?? '';
        const k = classes.get(kind) ?? 0;
        classes.set(kind, k + 1);
        if (b?.uuid) places.set(b.uuid, `b:${place}:${kind}:${k}`);
      }
    }
    return places;
  }

  /**
   * The ids of `from` that have an object at the same place in `to`.
   * @returns Id in `from` → id in `to`.
   */
  static match(from: Map<string, string>, to: Map<string, string>): Map<string, string> {
    const byPlace = new Map<string, string>();
    for (const [id, place] of to) byPlace.set(place, id);
    const ids = new Map<string, string>();
    for (const [id, place] of from) {
      const other = byPlace.get(place);
      if (other) ids.set(id, other);
    }
    return ids;
  }

  /**
   * A prefab made again (a model imported again) with the ids of the one it replaces, for
   * every object still at the same place, so the scenes' instances keep their overrides.
   * @param previous The prefab being replaced.
   * @param next The new prefab.
   * @returns `next` with the ids of `previous` where they match.
   */
  static keepIds(previous: PrefabData, next: PrefabData): PrefabData {
    const ids = PrefabIdMatch.match(PrefabIdMatch.places(next.objects, next.root), PrefabIdMatch.places(previous.objects, previous.root));
    const { objects } = Prefabs.remapIds(next.objects, (id) => ids.get(id) ?? id);
    return { ...next, root: ids.get(next.root) ?? next.root, objects };
  }

  /**
   * Gives an override set the ids of a newer prefab: every id `ids` has is replaced.
   * @param overrides The overrides, made against the older prefab.
   * @param ids Older prefab id → newer prefab id.
   */
  static remapOverrides(overrides: PrefabOverrideSet, ids: Map<string, string>): PrefabOverrideSet {
    const copy = (value: any): any => {
      if (typeof value === 'string') return ids.get(value) ?? value;
      if (Array.isArray(value)) return value.map(copy);
      if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v)]));
      return value;
    };
    return copy(overrides);
  }

  private static idOf(o: JsonSerializedData): string | undefined {
    return o?.['uuid'] ?? o?.['_uuid'];
  }
}
