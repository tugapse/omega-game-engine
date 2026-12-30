import { PropSet } from '../props/prop-set';
import { PaintedKinds } from './painted-kinds';
import { Smooth } from '../core/smooth';
import { TerrainPropEntry, MAX_PROP_ENTRIES, PROP_METRES } from './terrain-prop-entries';

/** The entries of a terrain's library: reading them, their size and where they grow. */
export class PropEntries {
  /**
   * Metres of one prop unit for a reference size: `metres` over the prop's
   * height or width. 1 while the prop is not loaded (nothing is drawn then).
   * @param set The loaded prop, if any.
   * @param metres The reference size (m).
   * @param by Measure the prop's height or its width.
   */
  static unit(set: PropSet | null | undefined, metres: number, by: 'height' | 'width'): number {
    const f = set?.header.footprint;
    if (!f) return 1;
    const across = by === 'height' ? f.height : f.radius * 2;
    return across > 0 ? metres / across : 1;
  }

  /** Metres of one unit of small stones at size 1: what their file says, or `PROP_METRES.stone` across. */
  static ofStone(set: PropSet): number {
    const { metres } = set.header;
    return metres ? PropEntries.unit(set, metres, 'height') : PropEntries.unit(set, PROP_METRES.stone, 'width');
  }

  /**
   * The entry with its size range times `unit`.
   * @param entry The entry.
   * @param unit The factor.
   */
  static scaled(entry: TerrainPropEntry, unit: number): TerrainPropEntry {
    return unit === 1 ? entry : { ...entry, size: [entry.size[0] * unit, entry.size[1] * unit] };
  }

  /**
   * A new entry with the usual numbers.
   * @param asset The prop, or `builtin:<name>`.
   * @param rest Anything to change.
   * @returns The entry.
   */
  static create(asset: string, rest: Partial<TerrainPropEntry> = {}): TerrainPropEntry {
    return { asset, weight: 1, layers: [], size: [0.8, 1.2], enabled: true, ...rest };
  }

  /**
   * Entries from saved data, cleaned: unknown fields dropped, numbers checked, at most MAX_PROP_ENTRIES.
   * @param raw What a scene holds.
   * @returns The entries ([] for anything else).
   */
  static read(raw: unknown): TerrainPropEntry[] {
    if (!Array.isArray(raw)) return [];
    const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    const pair = (v: unknown): [number, number] | undefined => (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? [v[0], v[1]] : undefined);
    const out: TerrainPropEntry[] = [];
    for (const e of raw) {
      if (!e || typeof e !== 'object' || typeof (e as TerrainPropEntry).asset !== 'string' || !(e as TerrainPropEntry).asset) continue;
      const r = e as Partial<TerrainPropEntry>;
      const entry: TerrainPropEntry = {
        asset: r.asset!,
        weight: Math.max(0, num(r.weight, 1)),
        layers: Array.isArray(r.layers) ? r.layers.filter((l) => Number.isInteger(l) && l >= 0 && l < 8) : [],
        size: pair(r.size) ?? [0.8, 1.2],
        enabled: r.enabled !== false,
      };
      const heights = pair(r.heights);
      if (heights) entry.heights = heights;
      if (typeof r.slope === 'number' && Number.isFinite(r.slope)) entry.slope = r.slope;
      const mark = PaintedKinds.read(r.mark);
      if (mark) entry.mark = mark;
      out.push(entry);
      if (out.length >= MAX_PROP_ENTRIES) break;
    }
    return out;
  }

  /**
   * The entries as saved (copies).
   * @param entries The library.
   */
  static write(entries: TerrainPropEntry[]): TerrainPropEntry[] {
    return entries.map((e) => structuredClone(e));
  }

  /**
   * How much a place suits an entry, 0 to 1: its layers' cover there (the
   * behaviour's own layers when it has none; none at all: 0), faded by its
   * heights and slope.
   * @param entry The entry.
   * @param cover The layers' weights at the place (8).
   * @param fallback The behaviour's own layers.
   * @param h The ground's height.
   * @param slope The ground's slope in degrees (ignored when the entry has no slope limit).
   */
  static fit(entry: TerrainPropEntry, cover: Float32Array, fallback: readonly number[], h: number, slope = 0): number {
    const layers = entry.layers.length ? entry.layers : fallback;
    let fit = 0;
    for (const l of layers) fit += cover[l] ?? 0;
    if (fit <= 0) return 0;
    if (entry.heights) {
      const fade = 6;
      fit *= Smooth.step(entry.heights[0] - fade, entry.heights[0] + fade, h) * (1 - Smooth.step(entry.heights[1] - fade, entry.heights[1] + fade, h));
    }
    if (entry.slope !== undefined) fit *= 1 - Smooth.step(entry.slope - 6, entry.slope, slope);
    return Math.min(fit, 1);
  }

  /**
   * Picks an entry by how well each fits times how common it is.
   * @param fits Each entry's fit.
   * @param entries The entries (their weights).
   * @param r A random number 0 to 1.
   * @returns The entry's index, or -1 when none fits.
   */
  static pick(fits: ArrayLike<number>, entries: readonly TerrainPropEntry[], r: number): number {
    let total = 0;
    for (let k = 0; k < entries.length; k++) total += fits[k] * entries[k].weight;
    if (total <= 0) return -1;
    let pick = r * total;
    for (let k = 0; k < entries.length; k++) {
      const share = fits[k] * entries[k].weight;
      if (share <= 0) continue;
      pick -= share;
      if (pick < 0) return k;
    }
    for (let k = entries.length - 1; k >= 0; k--) if (fits[k] * entries[k].weight > 0) return k;
    return -1;
  }
}
