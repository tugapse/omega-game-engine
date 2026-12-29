// Text in the world: signs, names over characters. The entity's place is the
// point the text is aligned to, and the text can always face the camera.
import { mat4, vec3 } from 'gl-matrix';
import { DrawableBehaviour } from '../behaviours/renderer/drawable-behaviour';
import { Color } from '../core/color';
import { QuadBatch } from '../core/quads/quad-batch';
import { QuadRenderer } from '../core/quads/quad-renderer';
import type { Sphere } from '../core/render/culling';
import { SavedFields } from '../core/saved-fields';
import { Camera } from '../entities/camera';
import { RenderLayer } from '../enums/render-layer.enum';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { TextBlock } from './text-block';
import type { TextAlign, TextVerticalAlign } from './text-layout';
import { TEXT_STYLE_FIELDS, TextStyle } from './text-style';

const SAVED = [...TEXT_STYLE_FIELDS, 'verticalAlign', 'maxWidth', 'faceCamera'] as const;
/** The text's y goes down, the world's up. */
const FLIP: mat4 = mat4.fromScaling(mat4.create(), [1, -1, 1]);
const matrix = mat4.create(), model = mat4.create();

export class TextBehaviour extends DrawableBehaviour implements TextStyle {
  static override instanciate(gl: WebGL2RenderingContext): TextBehaviour {
    return new TextBehaviour(gl);
  }

  protected override _className = 'TextBehaviour';
  override statsGroup = 'text';

  text = 'Text';
  font = '';
  weight = 400;
  italic = false;
  /** Height of the characters (m). */
  size = 0.5;
  color = new Color(1, 1, 1);
  align: TextAlign = 'center';
  /** Which part of the text is at the entity's height. */
  verticalAlign: TextVerticalAlign = 'middle';
  letterSpacing = 0;
  lineSpacing = 1;
  /** Goes on in the next line past this width (m); 0: never. */
  maxWidth = 0;
  /** Width of the line around the characters (m). */
  outline = 0;
  outlineColor = new Color(0, 0, 0);
  shadow = false;
  shadowColor = new Color(0, 0, 0, 0.6);
  shadowOffset = { x: 0.02, y: 0.03 };
  shadowBlur = 0.03;
  /** Always turned to the camera. */
  faceCamera = false;

  private readonly _block = new TextBlock();
  private readonly _batch = new QuadBatch();
  private _quads: QuadRenderer | null = null;
  private _painted = '';
  /** The text's box around the entity: left, bottom, right, top (m). */
  private _box: [number, number, number, number] = [0, 0, 0, 0];

  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    this.renderLayer = RenderLayer.TRANSPARENT;
  }

  override get trianglesDrawn(): number {
    return this._batch.count * 2;
  }

  /** The rectangle it takes around its entity, as last laid out: left, bottom, right and top (m). */
  get box(): readonly [number, number, number, number] {
    return this._box;
  }

  override beforeRender(): void {
    this.refresh();
  }

  override worldBounds(out: Sphere): boolean {
    if (!this.parent) return false;
    this.refresh();
    const [left, bottom, right, top] = this._box, m = this.parent.transform.modelMatrix;
    const scale = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]));
    vec3.set(out.center, m[12], m[13], m[14]);
    // About the entity: it stays the same when the text turns to the camera.
    out.radius = Math.max(Math.hypot(left, bottom), Math.hypot(right, top), Math.hypot(left, top), Math.hypot(right, bottom)) * scale;
    return true;
  }

  override draw(): void {
    const camera = Camera.mainCamera;
    this.refresh();
    if (!this._batch.count || !camera) return;
    this._quads ??= new QuadRenderer(this._gl);
    mat4.multiply(model, this.placed(camera), FLIP);
    mat4.multiply(matrix, camera.projectionMatrix, camera.viewMatrix);
    mat4.multiply(matrix, matrix, model);
    this._quads.draw(this._batch, matrix, { model, eye: camera.transform.worldPosition, fog: this.parent.scene?.sceneFog ?? null });
  }

  override destroy(): void {
    this._quads?.dispose();
    this._quads = null;
    super.destroy();
  }

  /** The entity's matrix, or one with its place and size turned as the camera is. */
  private placed(camera: Camera): mat4 {
    const m = this.parent.transform.modelMatrix;
    if (!this.faceCamera) return m;
    const v = camera.viewMatrix, out = mat4.clone(m);
    // The view's rows are the camera's axes in the world.
    for (let axis = 0; axis < 3; axis++) {
      const scale = Math.hypot(m[axis * 4], m[axis * 4 + 1], m[axis * 4 + 2]);
      for (let k = 0; k < 3; k++) out[axis * 4 + k] = v[axis + k * 4] * scale;
    }
    return out;
  }

  /** Lays the text out and makes its quads again if something about it changed. */
  private refresh(): void {
    const layout = this._block.layout(this, { width: this.maxWidth || undefined, wrap: this.maxWidth > 0 });
    if (!layout) return;
    const look = JSON.stringify([
      this.text, this.font, this.weight, this.italic, this.size, this.align, this.verticalAlign, this.letterSpacing, this.lineSpacing, this.maxWidth,
      [...this.color.toVec4()], this.outline, [...this.outlineColor.toVec4()],
      this.shadow && [[...this.shadowColor.toVec4()], this.shadowOffset, this.shadowBlur],
    ]);
    if (look === this._painted) return;
    const width = this.maxWidth || layout.width;
    const x = this.align === 'center' ? -width / 2 : this.align === 'right' ? -width : 0;
    const y = this.verticalAlign === 'middle' ? -layout.height / 2 : this.verticalAlign === 'bottom' ? -layout.height : 0;
    this._batch.clear();
    const complete = this._block.paint(this._batch, this, layout, { matrix: [1, 0, 0, 1, x, y] });
    // Characters still to be drawn: again in the next frame.
    this._painted = complete ? look : '';
    this._box = [x, -y - layout.height, x + width, -y];
  }

  override toJsonObject(): JsonSerializedData {
    return SavedFields.write(this, SAVED, super.toJsonObject());
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    SavedFields.read(this, SAVED, json);
  }
}
