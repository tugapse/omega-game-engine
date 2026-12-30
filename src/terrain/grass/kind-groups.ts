/** Kinds of grass that grow over the same layers, mixed among themselves. */
export interface KindGroup<K> {
  layers: number[];
  kinds: K[];
}

export class KindGroups {
  /**
   * The kinds by where they grow, in the order they come.
   * @param own The grass's own layers, for the kinds that name none.
   */
  static of<K extends { layers?: number[] }>(kinds: readonly K[], own: readonly number[]): KindGroup<K>[] {
    const groups = new Map<string, KindGroup<K>>();
    for (const kind of kinds) {
      const layers = [...(kind.layers?.length ? kind.layers : own)].sort((a, b) => a - b), key = layers.join();
      const group = groups.get(key);
      if (group) group.kinds.push(kind);
      else groups.set(key, { layers, kinds: [kind] });
    }
    return [...groups.values()];
  }
}
