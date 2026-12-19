// A place whose surroundings surfaces reflect, as in other engines: it
// photographs the scene all around it, and meshes inside its box reflect that
// in place of the sky alone. The box is the entity: as big as its scale
// (metres), turned as it is, with the probe in the middle.
import { mat4, vec3 } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { NumberRange } from '../core/range';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { CubeTarget } from './cube-target';

/** When a probe photographs its surroundings. */
export enum ProbeUpdate {
  /** When the scene loads, and again if it or the box moves. */
  Load = 0,
  /** That, and again every `everyFrames` while its box is in sight: for places where things move. */
  Frames = 1,
  /** Only when a script calls `capture()`. */
  Script = 2,
}

const NUMBERS = ['intensity', 'ambient', 'blend', 'range', 'everyFrames'] as const;

/** Photographs the scene around its entity for the surfaces in its box. */
export class ReflectionProbe extends EntityBehaviour {
  static override instanciate(): ReflectionProbe {
    return new ReflectionProbe();
  }

  protected override _className = 'ReflectionProbe';

  /** Strength of what it gives. */
  readonly intensity = new NumberRange(1, 0, 4, 0.05);
  /** How much of the light from all around comes from it too, in place of the scene's (0 to 1): darker rooms, coloured by their walls. */
  readonly ambient = new NumberRange(0, 0, 1, 0.05);
  /** How far around the box it still holds, less and less (m): a room's walls and floor are on the sides of its box. */
  readonly blend = new NumberRange(1, 0, 20, 0.1);
  /** How far it sees (m). */
  readonly range = new NumberRange(200, 1, 2000, 1);
  /** When it photographs. */
  updateMode = ProbeUpdate.Load;
  /**
   * With `ProbeUpdate.Frames`, how many frames go by from one renewal to the
   * next: 1 keeps renewing (a renewal takes 13 frames, a part in each), more
   * costs less, for places where little moves.
   */
  readonly everyFrames = new NumberRange(60, 1, 3600, 1);
  /** Side of each of the six photographs (texels): 64, 128, 256 or 512. */
  resolution = 128;

  /** The photographs in use, a blurrier level for each roughness; null before the first. Set by the renderer. */
  cube: CubeTarget | null = null;
  /** Where they were taken from. */
  readonly eye = vec3.create();
  /** Whether `capture` was called and it was not done yet. */
  requested = false;

  constructor() {
    super();
    this._serializationIgnoreKeys.push('cube', 'eye', 'requested');
  }

  /** Photographs the surroundings again, over the next frames. */
  capture(): void {
    this.requested = true;
  }

  /** The world → its box, 1 m a side around the origin. Null when it has no size. */
  worldToBox(out: mat4): mat4 | null {
    return mat4.invert(out, this.parent.transform.modelMatrix);
  }

  /** The box's size in the world (m). */
  size(out: vec3): vec3 {
    return mat4.getScaling(out, this.parent.transform.modelMatrix);
  }

  /** Whether a point of the world is in its box. */
  contains(point: vec3): boolean {
    const toBox = this.worldToBox(box);
    return !!toBox && ReflectionProbe.inBox(point, toBox);
  }

  /** Whether a point is in the box `toBox` leads to (`worldToBox`), or within `margin` (in boxes) of it. */
  static inBox(point: vec3, toBox: mat4, margin: ArrayLike<number> = NONE): boolean {
    const p = vec3.transformMat4(local, point, toBox);
    return Math.abs(p[0]) <= 0.5 + margin[0] && Math.abs(p[1]) <= 0.5 + margin[1] && Math.abs(p[2]) <= 0.5 + margin[2];
  }

  override destroy(): void {
    this.cube?.dispose();
    this.cube = null;
    super.destroy();
  }

  override toJsonObject(): JsonSerializedData {
    const json: JsonSerializedData = { ...super.toJsonObject(), updateMode: this.updateMode, resolution: this.resolution };
    for (const key of NUMBERS) json[key] = this[key].value;
    return json;
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    this.updateMode = json['updateMode'] ?? this.updateMode;
    this.resolution = json['resolution'] ?? this.resolution;
    for (const key of NUMBERS) this[key].value = json[key] ?? this[key].value;
  }
}

const box = mat4.create(), local = vec3.create(), NONE = [0, 0, 0];
