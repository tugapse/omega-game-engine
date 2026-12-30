import { vec3 } from 'gl-matrix';
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { defineInspector } from '../core/inspector/inspector-spec';
import { INSTANCE_FLOATS, Instancing } from '../core/render/instancing';
import { Resources } from '../core/resources/resources';
import { SavedFields } from '../core/saved-fields';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { PropDress } from './prop-dress';
import { PropSet, PropSets } from './prop-set';
import { PropVersions } from './prop-versions';

/** What is saved of its own. */
const SAVED = ['propUri', 'propVariant', 'windStrength', 'windAngle', 'windSpeed', 'receiveShadows'] as const;

/**
 * Draws one baked prop (a tree, a stone of the editor's Prop Creator) at its
 * entity, away from any terrain. The mesh, its levels of detail and the
 * textures come from the prop's file and are never saved in the scene; the
 * prop's own units are the entity's, so its scale gives its size.
 * @extends InstancedMeshRendererBehaviour
 */
export class PropRendererBehaviour extends InstancedMeshRendererBehaviour {
  static override instanciate(gl: WebGL2RenderingContext): PropRendererBehaviour {
    return new PropRendererBehaviour(gl);
  }
  protected override _className = 'PropRendererBehaviour';

  static readonly inspector = defineInspector<PropRendererBehaviour>({
    namespace: 'renderer',
    fields: {
      propUri: { hidden: true },
      propVariant: { header: 'Model', min: 0, label: 'Variant', tooltip: 'Which of its shapes is drawn, from 0' },
      windStrength: { header: 'Wind', min: 0, unit: 'm', label: 'Wind strength', tooltip: 'How far the wind moves its top. For what was made to move with it, such as trees' },
      windAngle: { header: 'Wind', range: { min: 0, max: 360, step: 1 }, unit: '°', label: 'Wind direction' },
      windSpeed: { header: 'Wind', min: 0, label: 'Wind speed' },
      // Told by the prop, or of many instances.
      meshUri: { hidden: true },
      enableCullFace: { hidden: true },
      tipShade: { hidden: true },
      alphaCutoff: { hidden: true },
      prop: { hidden: true },
      propNormalMap: { hidden: true },
      impostor: { hidden: true },
      drawCount: { hidden: true },
    },
  });

  /** The baked prop: `asset://<id>` or a URL of a .prop.bin. */
  propUri = '';
  /** Which of its variants, wrapped round those it has. */
  propVariant = 0;
  /** How far the wind moves its top (m); 0 for none. */
  windStrength = 0.25;
  /** Where the wind blows to, in degrees from +X towards +Z. */
  windAngle = 37;
  windSpeed = 0.9;

  /** The prop drawn, once loaded. */
  private set: PropSet | null = null;
  private level = 0;
  /** What was last asked for, drawn and blown. */
  private askedFor = '';
  private shownVariant = 0;
  private windKey = '';
  private loadingProp: Promise<void> = Promise.resolve();

  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    this._serializationIgnoreKeys.push('set', 'level', 'askedFor', 'shownVariant', 'windKey', 'loadingProp');
  }

  /** The prop drawn; null until it is loaded. */
  get propSet(): PropSet | null { return this.set; }

  /** The level of detail drawn (0 the finest). */
  get lod(): number { return this.level; }

  // Both are the prop's.
  override get serializesMesh(): boolean { return false; }
  override get serializesShader(): boolean { return false; }

  /** Props made without shadows cast none. */
  override get hasShadow(): boolean {
    return super.hasShadow && !!this.set?.header.shadows;
  }

  /** Resolves when the prop is loaded (or failed to). */
  override whenMeshLoaded(): Promise<void> {
    return this.loadingProp;
  }

  override initialize(): boolean {
    this.sync();
    return super.initialize();
  }

  override destroy(): void {
    // Whatever is still loading is no longer for it.
    this.askedFor = '';
    this.set = null;
    super.destroy();
  }

  /** Follows its fields and the prop's file, and takes the level of detail of the view. */
  override prepareView(planes: Float32Array, eye: vec3): void {
    super.prepareView(planes, eye);
    this.sync();
    const set = this.set;
    if (!set) return;
    const level = PropSets.lodAt(set.header, vec3.distance(this.transform.worldPosition, eye));
    if (level === this.level && this.propVariant === this.shownVariant) return;
    if (this.propVariant !== this.shownVariant) this.place(set);
    this.level = level;
    PropDress.show(this, set, this.propVariant, level);
  }

  override toJsonObject(): JsonSerializedData {
    const json = SavedFields.write(this, SAVED, super.toJsonObject());
    // The prop's, known only once it is loaded.
    delete json['enableCullFace'];
    return json;
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    SavedFields.read(this, SAVED, json);
  }

  /** Loads the prop when it is another one, or its file changed, and turns the wind. */
  private sync(): void {
    const key = this.propUri ? `${PropVersions.of(this.propUri)}:${this.propUri}` : '';
    if (key !== this.askedFor) {
      this.askedFor = key;
      if (key) this.loadingProp = this.load(this.propUri, key);
      else this.clear();
    }
    const wind = `${this.windStrength}:${this.windAngle}:${this.windSpeed}`;
    if (!this.set || wind === this.windKey) return;
    this.windKey = wind;
    this.wind = this.set.header.wind === 'none' ? null : this.blowing();
  }

  private async load(uri: string, key: string): Promise<void> {
    try {
      const set = await Resources.for(this._gl).getProp(uri);
      if (this.askedFor === key) this.show(set);
    } catch (error) {
      // What it drew before stays.
      console.warn(`PropRenderer: the prop ${uri} could not be loaded.`, error);
    }
  }

  private show(set: PropSet): void {
    this.set = set;
    this.level = 0;
    PropDress.dress(this._gl, this, set, this.blowing());
    PropDress.show(this, set, this.propVariant, 0);
    this.place(set);
    if (this._initialized) this.initializeShader();
  }

  private clear(): void {
    this.set = null;
    this.shader = undefined;
    this.setInstances(new Float32Array(0));
  }

  /** One instance, at the entity, with the bounds of the finest mesh. */
  private place(set: PropSet): void {
    const one = new Float32Array(INSTANCE_FLOATS);
    Instancing.pack(one, 0, 0, 0, 0);
    this.shownVariant = this.propVariant;
    this.setInstances(one, 1, PropSets.mesh(set, this.propVariant, 0)?.localSphere);
  }

  private blowing(): [number, number, number, number] | null {
    if (!(this.windStrength > 0)) return null;
    const angle = (this.windAngle * Math.PI) / 180;
    return [Math.cos(angle), Math.sin(angle), this.windStrength, this.windSpeed];
  }
}
