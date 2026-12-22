// A place whose surroundings surfaces reflect, as in other engines: it
// photographs the scene all around it, and meshes inside its box reflect that
// in place of the sky alone. The box is the entity: as big as its scale
// (metres), turned as it is, with the probe in the middle.
import { mat4, vec3 } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { NumberRange } from '../core/range';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { CubeTarget } from './cube-target';

/**
 * Enumeration defining when a reflection probe should update its captured environment.
 * @enum ProbeUpdate
 */
export enum ProbeUpdate {
  /** When the scene loads, and again if it or the box moves. */
  Load = 0,
  /** That, and again every `everyFrames` while its box is in sight: for places where things move. */
  Frames = 1,
  /** Only when a script calls `capture()`. */
  Script = 2,
}

/**
 * Defines the names of configurable numeric properties on the ReflectionProbe.
 * @type {readonly string[]}
 */
const NUMBERS = ['intensity', 'ambient', 'blend', 'range', 'everyFrames'] as const;

/**
 * Photographs the scene around its entity for the surfaces in its box.
 * This class manages the capture and properties of a reflection probe, allowing surfaces
 * within its defined volume to reflect the surrounding environment instead of just the skybox.
 * @extends EntityBehaviour
 */
export class ReflectionProbe extends EntityBehaviour {
  /**
   * Creates a new instance of ReflectionProbe.
   * @returns {ReflectionProbe} A new ReflectionProbe instance.
   */
  static override instanciate(): ReflectionProbe {
    return new ReflectionProbe();
  }

  protected override _className = 'ReflectionProbe';

  /**
   * Strength of what it gives.
   * @type {NumberRange}
   */
  readonly intensity = new NumberRange(1, 0, 4, 0.05);
  /**
   * How much of the light from all around comes from it too, in place of the scene's (0 to 1): darker rooms, coloured by their walls.
   * @type {NumberRange}
   */
  readonly ambient = new NumberRange(0, 0, 1, 0.05);
  /**
   * How far around the box it still holds, less and less (m): a room's walls and floor are on the sides of its box.
   * @type {NumberRange}
   */
  readonly blend = new NumberRange(1, 0, 20, 0.1);
  /**
   * How far it sees (m).
   * @type {NumberRange}
   */
  readonly range = new NumberRange(200, 1, 2000, 1);
  /**
   * When it photographs.
   * @type {ProbeUpdate}
   */
  updateMode = ProbeUpdate.Load;
  /**
   * With `ProbeUpdate.Frames`, how many frames go by from one renewal to the
   * next: 1 keeps renewing (a renewal takes 13 frames, a part in each), more
   * costs less, for places where little moves.
   * @type {NumberRange}
   */
  readonly everyFrames = new NumberRange(60, 1, 3600, 1);
  /** Side of each of the six photographs (texels): 64, 128, 256 or 512. */
  resolution = 128;

  /**
   * The photographs in use, a blurrier level for each roughness; null before the first. Set by the renderer.
   * @type {CubeTarget | null}
   */
  cube: CubeTarget | null = null;
  /**
   * Where they were taken from.
   * @type {vec3}
   */
  readonly eye = vec3.create();
  /**
   * Whether `capture` was called and it was not done yet.
   * @type {boolean}
   */
  requested = false;

  /**
   * Creates an instance of ReflectionProbe.
   */
  constructor() {
    super();
    this._serializationIgnoreKeys.push('cube', 'eye', 'requested');
  }

  /**
   * Photographs the surroundings again, over the next frames.
   */
  capture(): void {
    this.requested = true;
  }

  /**
   * Transforms the world space matrix into the probe's local box space matrix.
   * @param {mat4} out - The output matrix to store the inverted transformation.
   * @returns {mat4 | null} The resulting transformation matrix, or null if inversion fails.
   */
  worldToBox(out: mat4): mat4 | null {
    return mat4.invert(out, this.parent.transform.modelMatrix);
  }

  /**
   * Retrieves the size of the box in world units (meters).
   * @param {vec3} out - The output vector to store the size.
   * @returns {vec3} The size vector.
   */
  size(out: vec3): vec3 {
    return mat4.getScaling(out, this.parent.transform.modelMatrix);
  }

  /**
   * Checks if a given world point lies within the reflection probe's bounding box.
   * @param {vec3} point - The world point to check.
   * @returns {boolean} True if the point is contained within the box.
   */
  contains(point: vec3): boolean {
    const toBox = this.worldToBox(box);
    return !!toBox && ReflectionProbe.inBox(point, toBox);
  }

  /**
   * Checks if a world point is within the specified box, optionally including a margin.
   * @static
   * @param {vec3} point - The world point to check.
   * @param {mat4} toBox - The transformation matrix defining the box in local space.
   * @param {ArrayLike<number>} [margin=NONE] - An array defining the margin in box units [x, y, z].
   * @returns {boolean} True if the point is within the box or its margin.
   */
  static inBox(point: vec3, toBox: mat4, margin: ArrayLike<number> = NONE): boolean {
    const p = vec3.transformMat4(local, point, toBox);
    return Math.abs(p[0]) <= 0.5 + margin[0] && Math.abs(p[1]) <= 0.5 + margin[1] && Math.abs(p[2]) <= 0.5 + margin[2];
  }

  /**
   * Cleans up resources associated with the probe, such as the cube texture.
   */
  override destroy(): void {
    this.cube?.dispose();
    this.cube = null;
    super.destroy();
  }

  /**
   * Serializes the probe's state into a JSON structure.
   * @returns {JsonSerializedData} The serialized data object.
   */
  override toJsonObject(): JsonSerializedData {
    const json: JsonSerializedData = { ...super.toJsonObject(), updateMode: this.updateMode, resolution: this.resolution };
    for (const key of NUMBERS) json[key] = this[key].value;
    return json;
  }

  /**
   * Deserializes the probe's state from a JSON structure.
   * @param {JsonSerializedData} json - The JSON data to load from.
   */
  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    this.updateMode = json['updateMode'] ?? this.updateMode;
    this.resolution = json['resolution'] ?? this.resolution;
    for (const key of NUMBERS) this[key].value = json[key] ?? this[key].value;
  }
}

const box = mat4.create(), local = vec3.create(), NONE = [0, 0, 0];