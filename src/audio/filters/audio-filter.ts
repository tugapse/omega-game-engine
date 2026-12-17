import { JsonSerializable } from '../../core/json-serializable';
import { ObjectInstanciator } from '../../core/object-instanciator';
import { JsonSerializedData } from '../../interfaces/json-serialized-data';
import { SmoothParam } from '../audio-param';

/** The audio nodes a filter made: sound goes into `input` and comes out of `output`. */
export interface AudioFilterNodes {
  input: AudioNode;
  output: AudioNode;
  /** Whatever else `apply` needs to reach. */
  [key: string]: any;
}

/**
 * A step sound goes through, on an emitter or on the listener. Subclasses make
 * their nodes in `build` and pass their fields on in `apply`, which runs after
 * `build` and then whenever a field changed:
 *
 * ```ts
 * export class MuffleFilter extends AudioFilter {
 *   protected override _className = 'MuffleFilter';
 *   frequency = 500;
 *   build(ctx: BaseAudioContext) {
 *     const node = ctx.createBiquadFilter();
 *     return { input: node, output: node };
 *   }
 *   apply(nodes: AudioFilterNodes) {
 *     this.glide(nodes, nodes.input.frequency, this.frequency);
 *   }
 * }
 * ```
 *
 * Register it with `ObjectInstanciator.addDependency` (type `ClassType.AudioFilter`)
 * so that scenes can load it and the editor lists it.
 */
export abstract class AudioFilter extends JsonSerializable {
  /** Off: the sound passes by unchanged. */
  enabled = true;

  constructor() {
    super('AudioFilter');
  }

  /** Makes this filter's nodes. One filter can be built several times, so keep nothing of them on `this`. */
  abstract build(ctx: BaseAudioContext): AudioFilterNodes;

  /** Passes the fields on to the nodes. */
  abstract apply(nodes: AudioFilterNodes): void;

  /** Seconds the filter goes on sounding after its input stops (echoes). */
  get tail(): number {
    return 0;
  }

  /** Moves a parameter to a value without a click; at once when the nodes are new. */
  protected glide(nodes: AudioFilterNodes, param: AudioParam, value: number): void {
    SmoothParam.glide(param, value, nodes.input.context?.currentTime ?? 0, !applied.has(nodes));
  }

  override toJsonObject(): JsonSerializedData {
    return this.serializeAutomatically();
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson({ ...json, name: json['name'] ?? '' });
    this.deserializeAutomatically(json);
  }
}

/** Nodes that were applied once: later changes glide. */
const applied = new WeakSet<AudioFilterNodes>();

/** Applies filters to their nodes, and reads them from JSON. */
export class AudioFilters {
  /** @internal Applies a filter and remembers that its nodes are in use. */
  static apply(filter: AudioFilter, nodes: AudioFilterNodes): void {
    filter.apply(nodes);
    applied.add(nodes);
  }

  /** A filter from its saved data. */
  static fromJson(json: JsonSerializedData): AudioFilter {
    const known = !!ObjectInstanciator.getDependency(json['className']);
    const filter = known ? ObjectInstanciator.instanciateObjectFromJsonData<AudioFilter>(json['className']) : undefined;
    if (!(filter instanceof AudioFilter)) return new UnknownAudioFilter({ ...json });
    filter.fromJson(json);
    return filter;
  }

  /** A list of filters from its saved data; anything else gives an empty list. */
  static listFromJson(json: unknown): AudioFilter[] {
    return Array.isArray(json) ? json.filter((f) => f && typeof f === 'object').map(AudioFilters.fromJson) : [];
  }
}

/** A saved filter whose class is not there (a script not compiled): keeps its data and lets the sound through. */
export class UnknownAudioFilter extends AudioFilter {
  constructor(private readonly data: JsonSerializedData) {
    super();
    this._className = data['className'];
    this.enabled = data['enabled'] !== false;
  }

  build(ctx: BaseAudioContext): AudioFilterNodes {
    const node = ctx.createGain();
    return { input: node, output: node };
  }

  apply(): void {}

  override toJsonObject(): JsonSerializedData {
    return { ...this.data, enabled: this.enabled };
  }
}

