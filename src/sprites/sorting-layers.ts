/**
 * The named layers 2D renderers are drawn in, back to front, as a game lists
 * them (a project's settings set them when it loads). Inside a layer, a
 * renderer's order in layer decides; renderers that tie are drawn farthest first.
 */
export class SortingLayers {
  /** The layer every renderer starts in; always there, even if a list leaves it out. */
  static readonly DEFAULT = 'Default';
  /** How many orders a layer has room for: orders in layer go from -SPAN/2 to SPAN/2. */
  static readonly SPAN = 65536;

  private static _names: string[] = [SortingLayers.DEFAULT];

  /** The layers, back to front. */
  static get names(): readonly string[] {
    return SortingLayers._names;
  }

  /** Sets the layers, back to front; `Default` is added first when the list has none. */
  static set(names: readonly string[]): void {
    const unique = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
    if (!unique.includes(SortingLayers.DEFAULT)) unique.unshift(SortingLayers.DEFAULT);
    SortingLayers._names = unique;
  }

  /** Where a layer is in the list; a name not in it counts as `Default`. */
  static indexOf(layer: string): number {
    const i = SortingLayers._names.indexOf(layer);
    return i >= 0 ? i : SortingLayers._names.indexOf(SortingLayers.DEFAULT);
  }

  /** One number for the layer and the order in it: lower is drawn first. */
  static drawOrder(layer: string, orderInLayer: number): number {
    const half = SortingLayers.SPAN / 2;
    const order = Math.max(-half, Math.min(half - 1, Math.round(orderInLayer)));
    return SortingLayers.indexOf(layer) * SortingLayers.SPAN + order;
  }
}
