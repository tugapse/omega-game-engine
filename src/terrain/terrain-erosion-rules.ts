// Erosion with rules, as a behaviour on the terrain's entity: its settings
// are saved with the scene and applied on demand ("Erode now"), after a
// Generate, or to each chunk grown. Two kinds:
//   - hydraulic: the engine's water drops (`erode`), run over every chunk;
//   - thermal: earth slides down wherever the ground is steeper than a
//     talus angle, which softens cliffs into scree slopes.
// The rules say where it acts: a slope band, a height band, the layers and
// the biomes, each with a soft edge. The erosion is worked out over the whole
// area, then blended into the old heights by the rules' weight there, so a
// rule's edge never leaves a step.
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { TerrainChunkData } from './terrain-data';
import { TerrainBehaviour } from './terrain-behaviour';
import { ErosionRules, DEFAULT_EROSION_RULES, RuledErosion } from './ruled-erosion';

/**
 * @class TerrainErosionBehaviour
 * @description Implements the erosion logic as a behavior attached to a Terrain entity. It manages
 * the erosion rules and applies the simulation when triggered.
 */
export class TerrainErosionBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainErosionBehaviour';

  /**
   * @method instanciate
   * @description Factory method to create a new instance of TerrainErosionBehaviour.
   * @param gl The WebGL2RenderingContext required for initialization.
   * @returns {TerrainErosionBehaviour} A new instance of the behaviour.
   */
  static override instanciate(gl: WebGL2RenderingContext): TerrainErosionBehaviour {
    return new TerrainErosionBehaviour(gl);
  }

  rules: ErosionRules = structuredClone(DEFAULT_EROSION_RULES);
  /** Erode by the rules right after the relief generator runs (in the same undo step). */
  afterGenerate = false;
  /** Erode each chunk grown. */
  onGrow = false;

  /**
   * @constructor
   * @param gl The WebGL2RenderingContext.
   */
  constructor(public gl: WebGL2RenderingContext) {
    super();
    this._serializationIgnoreKeys.push('gl', 'rules');
  }

  /**
   * @getter terrain
   * @description Retrieves the associated TerrainBehaviour instance, if available.
   * @returns {TerrainBehaviour | undefined} The terrain behaviour object.
   */
  get terrain(): TerrainBehaviour | undefined {
    return this.parent?.getBehaviour(TerrainBehaviour) ?? undefined;
  }

  /**
   * @method toJsonObject
   * @description Serializes the behaviour state into a JSON structure, including the current erosion rules.
   * @returns {JsonSerializedData} The serialized data object.
   */
  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), rules: structuredClone(this.rules) };
  }

  /**
   * @method fromJson
   * @description Deserializes the behaviour state from a JSON object, restoring the erosion rules.
   * @param jsonObject The JSON data containing the behaviour state.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { rules, ...rest } = jsonObject as { rules?: Partial<ErosionRules> } & JsonSerializedData;
    this.deserializeAutomatically(rest);
    if (rules && typeof rules === 'object') this.rules = { ...structuredClone(DEFAULT_EROSION_RULES), ...structuredClone(rules) };
  }

  /**
   * @method apply
   * @description Executes the erosion simulation on the terrain. This can be called once (e.g., after generation)
   * or iteratively (e.g., on chunk growth).
   * @param chunks Optional array of chunks to target. If omitted, all chunks are processed.
   * @param inStroke Flag indicating if the operation is part of an ongoing user stroke.
   * @returns {boolean} True if the terrain heights were modified, false otherwise.
   */
  apply(chunks?: TerrainChunkData[], inStroke = false): boolean {
    const t = this.terrain;
    if (!t) return false;
    const targets = chunks ?? t.grid.all();
    if (!inStroke) t.beginStroke('heights');
    // The erosion reaches a little past its chunks: their neighbours are saved too.
    const saved = new Set<TerrainChunkData>();
    for (const c of targets) {
      for (const o of t.grid.all()) if (Math.abs(o.cx - c.cx) <= 1 && Math.abs(o.cz - c.cz) <= 1 && !saved.has(o)) { saved.add(o); t.history.save(o); }
    }
    const changed = RuledErosion.erode(t, this.rules, chunks);
    if (!inStroke) t.endStroke();
    return changed;
  }
}