// Full-screen effects for the cameras in a place: a box as big as its entity's
// scale (metres), or the whole scene. Volumes add up by priority.
import { mat4, vec3 } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { Color } from '../core/color';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import {
  POST_EFFECTS, AberrationLook, AutoExposureLook, BloomLook, ColorTableLook, DepthOfFieldLook, GradingLook, GrainLook, OcclusionLook,
  PostEffectName, PostLooks, VignetteLook,
} from './post-look';

/** An effect of a volume: only those that are enabled change the picture. */
export type VolumeEffect<T> = T & { enabled: boolean };

const FIELDS = ['isGlobal', 'priority', 'weight', 'blend'] as const;

const toBox = mat4.create(), local = vec3.create(), nearest = vec3.create();

/** Bloom, colours, contact shadows, depth of field… for the cameras inside its entity's box, or for all. */
export class PostProcessVolume extends EntityBehaviour {
  static override instanciate(): PostProcessVolume {
    return new PostProcessVolume();
  }

  protected override _className = 'PostProcessVolume';

  /** For the whole scene, wherever the camera is. Otherwise only in the entity's box. */
  isGlobal = true;
  /** Volumes with more go over those with less. */
  priority = 0;
  /** How much of it counts, 0 to 1: a script can fade it in and out. */
  weight = 1;
  /** How far outside its box it still counts, less and less (m). */
  blend = 1;

  readonly occlusion: VolumeEffect<OcclusionLook>;
  readonly depthOfField: VolumeEffect<DepthOfFieldLook>;
  readonly autoExposure: VolumeEffect<AutoExposureLook>;
  readonly bloom: VolumeEffect<BloomLook>;
  readonly grading: VolumeEffect<GradingLook>;
  readonly vignette: VolumeEffect<VignetteLook>;
  readonly aberration: VolumeEffect<AberrationLook>;
  readonly grain: VolumeEffect<GrainLook>;
  readonly colorTable: VolumeEffect<ColorTableLook>;

  constructor() {
    super();
    const { occlusion, depthOfField, autoExposure, bloom, grading, vignette, aberration, grain, colorTable } = PostLooks.effects();
    // Enabling an effect shows it at once.
    this.occlusion = { ...occlusion, enabled: false, intensity: 1 };
    this.depthOfField = { ...depthOfField, enabled: false, intensity: 0.5 };
    this.autoExposure = { ...autoExposure, enabled: false, intensity: 1 };
    this.bloom = { ...bloom, enabled: false, intensity: 0.6 };
    this.grading = { ...grading, enabled: false };
    this.vignette = { ...vignette, enabled: false, intensity: 0.25 };
    this.aberration = { ...aberration, enabled: false, intensity: 0.3 };
    this.grain = { ...grain, enabled: false, intensity: 0.3 };
    this.colorTable = { ...colorTable, enabled: false, intensity: 1 };
  }

  /** How much it counts for a camera at `eye`, 0 to 1. */
  weightAt(eye: vec3): number {
    const own = Math.min(Math.max(this.weight, 0), 1);
    if (this.isGlobal || !own) return own;
    const matrix = this.parent.transform.modelMatrix;
    if (!mat4.invert(toBox, matrix)) return 0;
    vec3.transformMat4(local, eye, toBox);
    for (let i = 0; i < 3; i++) nearest[i] = Math.min(Math.max(local[i], -0.5), 0.5);
    if (vec3.exactEquals(nearest, local)) return own;
    if (this.blend <= 0) return 0;
    const away = vec3.distance(vec3.transformMat4(nearest, nearest, matrix), eye);
    return own * Math.max(1 - away / this.blend, 0);
  }

  override toJsonObject(): JsonSerializedData {
    const json: JsonSerializedData = { ...super.toJsonObject() };
    for (const key of FIELDS) json[key] = this[key];
    for (const name of POST_EFFECTS) json[name] = PostProcessVolume.write(this[name]);
    return json;
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    for (const key of FIELDS) (this as Record<string, unknown>)[key] = json[key] ?? this[key];
    for (const name of POST_EFFECTS) PostProcessVolume.read(this[name], json[name]);
  }

  /** Copies an effect's values, or those of a ready-made look, and enables it. */
  setEffect(name: PostEffectName, values: object): void {
    PostProcessVolume.read(this[name], { enabled: true, ...values });
  }

  private static write(effect: object): JsonSerializedData {
    return Object.fromEntries(Object.entries(effect).map(([key, v]) => [key, v instanceof Color ? v.toJsonObject() : v]));
  }

  private static read(effect: object, json: JsonSerializedData | undefined): void {
    const fields = effect as Record<string, unknown>;
    for (const [key, value] of Object.entries(json ?? {})) {
      const current = fields[key];
      if (current instanceof Color) {
        if (value && typeof value === 'object') current.set(value.r, value.g, value.b, value.a ?? 1);
      } else if (typeof value === typeof current) fields[key] = value;
    }
  }
}
