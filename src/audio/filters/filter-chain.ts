import { AudioFilter, AudioFilterNodes, AudioFilters } from './audio-filter';

/**
 * @interface Built
 * @description Holds the state and associated audio nodes for a specific AudioFilter instance within the chain.
 */
interface Built {
  nodes: AudioFilterNodes;
  /** The fields last passed on for this filter instance. */
  applied: Record<string, unknown>;
}

/**
 * @class FilterChain
 * @description Manages the ordered sequence of audio filters, connecting them from an input gain node to an output gain node.
 * It handles the dynamic re-wiring and parameter synchronization of the filters based on an external list.
 */
export class FilterChain {
  readonly input: GainNode;
  readonly output: GainNode;
  private readonly built = new Map<AudioFilter, Built>();
  private order: AudioFilter[] = [];

  /**
   * @constructor
   * @param {BaseAudioContext} ctx - The base audio context used to create the gain nodes.
   */
  constructor(private readonly ctx: BaseAudioContext) {
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.input.connect(this.output);
  }

  /**
   * Makes the nodes match the list: filters added, removed, moved, switched or edited.
   * @param {readonly AudioFilter[]} filters - The current list of enabled audio filters to be processed.
   */
  sync(filters: readonly AudioFilter[]): void {
    const wanted = filters.filter((f) => f.enabled);
    if (wanted.length !== this.order.length || wanted.some((f, i) => f !== this.order[i])) this.rewire(wanted);
    for (const filter of wanted) {
      const built = this.built.get(filter)!;
      const fields = FilterChain.fieldsOf(filter);
      if (FilterChain.same(fields, built.applied)) continue;
      built.applied = fields;
      try {
        AudioFilters.apply(filter, built.nodes);
      } catch (error) {
        console.error(`Audio filter '${filter.className}' failed:`, error);
      }
    }
  }

  /**
   * Seconds the chain goes on sounding after its input stops.
   * @returns {number} The total tail time of all filters in the chain.
   */
  get tail(): number {
    return this.order.reduce((sum, filter) => sum + filter.tail, 0);
  }

  /**
   * Takes every node apart, disconnecting all connections and clearing internal state.
   */
  dispose(): void {
    this.input.disconnect();
    for (const { nodes } of this.built.values()) nodes.output.disconnect();
    this.output.disconnect();
    this.built.clear();
    this.order = [];
  }

  /**
   * A filter's nodes; one that fails (a project's own script) lets the sound through instead of stopping the game.
   * @param {AudioFilter} filter - The audio filter instance to build nodes for.
   * @returns {AudioFilterNodes} The constructed audio nodes for the filter.
   */
  private build(filter: AudioFilter): AudioFilterNodes {
    try {
      return filter.build(this.ctx);
    } catch (error) {
      console.error(`Audio filter '${filter.className}' failed:`, error);
      const node = this.ctx.createGain();
      return { input: node, output: node };
    }
  }

  /**
   * Rebuilds the entire audio connection graph when the filter order or set changes.
   * @param {AudioFilter[]} wanted - The new, desired ordered list of active filters.
   */
  private rewire(wanted: AudioFilter[]): void {
    this.input.disconnect();
    for (const filter of this.order) this.built.get(filter)!.nodes.output.disconnect();
    for (const filter of this.built.keys()) if (!wanted.includes(filter)) this.built.delete(filter);
    let from: AudioNode = this.input;
    for (const filter of wanted) {
      let built = this.built.get(filter);
      if (!built) {
        built = { nodes: this.build(filter), applied: {} };
        this.built.set(filter, built);
      }
      from.connect(built.nodes.input);
      from = built.nodes.output;
    }
    from.connect(this.output);
    this.order = wanted;
  }

  /**
   * A filter's own plain fields.
   * @param {AudioFilter} filter - The filter instance whose fields are to be extracted.
   * @returns {Record<string, unknown>} An object containing only primitive, non-internal fields.
   */
  private static fieldsOf(filter: AudioFilter): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(filter)) {
      const value = filter[key];
      if (key[0] !== '_' && (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean')) out[key] = value;
    }
    return out;
  }

  /**
   * Checks if two field records are identical.
   * @param {Record<string, unknown>} a - The first field record.
   * @param {Record<string, unknown>} b - The second field record.
   * @returns {boolean} True if both records have the same keys and corresponding values.
   */
  private static same(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
  }
}