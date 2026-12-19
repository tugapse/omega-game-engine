// The root of an interface: the elements under its entity are drawn on the
// screen, over the finished picture, or on a plane in the world.
import { mat4, vec3 } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import type { AffineMatrix } from '../core/quads/affine';
import { QuadRenderer } from '../core/quads/quad-renderer';
import type { Sphere } from '../core/render/culling';
import { SavedFields } from '../core/saved-fields';
import { Camera } from '../entities/camera';
import type { SceneEntity } from '../entities/entity';
import { RenderLayer } from '../enums/render-layer.enum';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { SafeArea } from './safe-area';
import { UiControl } from './ui-control';
import { UiElement } from './ui-element';
import { UiInteraction } from './ui-interaction';
import type { UiNode } from './ui-node';
import { UiPainter } from './ui-painter';
import type { UiBox, UiPoint } from './ui-rect';
import { UiScroll } from './ui-scroll';
import { UiSolver } from './ui-solver';
import { UiTweens } from './ui-tween';

const SAVED = [
  'mode', 'order', 'scaling', 'reference', 'match', 'safeArea', 'modal', 'worldSize', 'unitsPerMetre',
] as const;

/** Where a screen canvas is drawn, in pixels of the drawing buffer. */
export interface UiViewport {
  /** The screen's size. */
  width: number;
  height: number;
  /** Pixels of the buffer in a CSS pixel. */
  density: number;
  /** Where the screen starts and how much bigger it is drawn (the editor's own view). */
  x: number;
  y: number;
  zoom: number;
}

const matrix = mat4.create(), model = mat4.create();

export class UiCanvas extends RendererBehaviour {
  static override instanciate(gl: WebGL2RenderingContext): UiCanvas {
    return new UiCanvas(gl);
  }

  protected override _className = 'UiCanvas';
  override statsGroup = 'ui';

  /** On the screen, or on a plane at its entity. */
  mode: 'screen' | 'world' = 'screen';
  /** Screen canvases with a higher one are drawn over the others. */
  order = 0;
  /** `scale`: everything grows with the screen; `constant`: a unit is always a CSS pixel. */
  scaling: 'scale' | 'constant' = 'scale';
  /** The screen it was made for. */
  reference: UiPoint = { x: 1280, y: 720 };
  /** Scaling: by the width (0), by the height (1), or between them. */
  match = 0.5;
  /** Keeps its elements out of a phone's notch. */
  safeArea = true;
  /**
   * While it is shown only it answers: the game gets neither the pointer nor the
   * keys that move between its elements, which also work with a gamepad.
   */
  modal = false;
  /** In the world: its size in units. */
  worldSize: UiPoint = { x: 400, y: 200 };
  unitsPerMetre = 200;

  /** Its elements as they were last placed, in the order they are drawn. */
  nodes: UiNode[] = [];
  /** Its size in units, then. */
  width = 0;
  height = 0;
  /** Movements of its elements. */
  readonly tweens = new UiTweens();

  /** Pixels of the buffer per unit, and where (0, 0) is. */
  private _scale = 1;
  private _origin: UiPoint = { x: 0, y: 0 };
  private _density = 1;
  private _painter: UiPainter | null = null;
  private _quads: QuadRenderer | null = null;

  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    this.renderLayer = RenderLayer.TRANSPARENT;
    this.castShadows = false;
  }

  /** The canvas an element is in. */
  static of(entity: SceneEntity | null | undefined): UiCanvas | null {
    for (let t = entity?.transform ?? null; t; t = t.parent) {
      const canvas = t.parentEntity?.getBehaviour(UiCanvas);
      if (canvas) return canvas;
    }
    return null;
  }

  /** It is on, and so is its entity. */
  get shown(): boolean {
    return this.active && !!this.parent?.active && this.parent.show;
  }

  override get serializesMesh(): boolean {
    return false;
  }

  /** The pipeline draws screen canvases at the end: they are not part of the scene. */
  override get isEmpty(): boolean {
    return this.mode !== 'world';
  }

  override get trianglesDrawn(): number {
    return (this._painter?.batch.count ?? 0) * 2;
  }

  override initialize(): boolean {
    UiInteraction.add(this);
    return super.initialize();
  }

  override update(elapsed: number): void {
    super.update(elapsed);
    this.tweens.update(elapsed);
    UiInteraction.update(this, elapsed);
  }

  override destroy(): void {
    UiInteraction.remove(this);
    this._quads?.dispose();
    this._quads = null;
    super.destroy();
  }

  override worldBounds(out: Sphere): boolean {
    if (!this.parent || this.mode !== 'world') return false;
    const m = this.parent.transform.modelMatrix;
    const scale = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6])) / this.unitsPerMetre;
    vec3.set(out.center, m[12], m[13], m[14]);
    out.radius = (Math.hypot(this.worldSize.x, this.worldSize.y) / 2) * scale;
    return true;
  }

  /** In the world: called with the scene's transparent meshes. */
  override draw(): void {
    const camera = Camera.mainCamera;
    if (this.mode !== 'world' || !camera) return;
    this.place({ x: 0, y: 0, width: this.worldSize.x, height: this.worldSize.y });
    this._scale = 0;
    this.paint();
    this.worldMatrix(model);
    mat4.multiply(matrix, camera.projectionMatrix, camera.viewMatrix);
    mat4.multiply(matrix, matrix, model);
    this.quads.draw(this._painter!.batch, matrix, { model, eye: camera.transform.worldPosition, fog: this.parent.scene?.sceneFog ?? null });
  }

  /**
   * Draws it on the screen. The frame buffer and the viewport are already set.
   * @param view The screen.
   * @param width The buffer's width.
   * @param height The buffer's height.
   * @returns The number of draws.
   */
  drawScreen(view: UiViewport, width: number, height: number): number {
    this.fit(view);
    this.paint();
    const s = this._scale, { x, y } = this._origin;
    mat4.set(matrix, (2 * s) / width, 0, 0, 0, 0, (-2 * s) / height, 0, 0, 0, 0, 1, 0, (2 * x) / width - 1, 1 - (2 * y) / height, 0, 1);
    return this.quads.draw(this._painter!.batch, matrix);
  }

  /** From its units to pixels of the buffer, as it was last drawn on a screen. */
  get onScreen(): AffineMatrix {
    return [this._scale, 0, 0, this._scale, this._origin.x, this._origin.y];
  }

  /** Works out its size in units and places its elements for a screen. One of the world is as big as its plane. */
  fit(view: UiViewport): void {
    const onPlane = this.mode === 'world';
    const unit = view.density * view.zoom * (onPlane ? 1 : UiCanvas.scaleFor(this, view.width / view.density, view.height / view.density));
    this._scale = unit;
    this._density = view.density;
    this._origin = { x: view.x, y: view.y };
    const inner = unit / view.zoom, width = view.width / inner, height = view.height / inner;
    const box = { x: 0, y: 0, width, height };
    if (this.safeArea && !onPlane) {
      const i = SafeArea.insets, k = view.density / inner;
      Object.assign(box, { x: i.left * k, y: i.top * k, width: width - (i.left + i.right) * k, height: height - (i.top + i.bottom) * k });
    }
    this.place(box, width, height);
  }

  /** CSS pixels per unit on a screen (its size in CSS pixels). */
  static scaleFor(canvas: Pick<UiCanvas, 'scaling' | 'reference' | 'match'>, width: number, height: number): number {
    if (canvas.scaling === 'constant' || !(width > 0) || !(height > 0)) return 1;
    const x = Math.log2(width / Math.max(1, canvas.reference.x)), y = Math.log2(height / Math.max(1, canvas.reference.y));
    return 2 ** (x + (y - x) * canvas.match);
  }

  /**
   * The point of the canvas under one of the screen.
   * @param x CSS pixels from the left of the game's picture.
   * @param y CSS pixels from its top.
   * @returns The point in units, and how far it is (m; 0 on the screen), or null when it is not over it.
   */
  pointAt(x: number, y: number): (UiPoint & { distance: number }) | null {
    if (this.mode === 'screen') {
      return { x: (x * this._density - this._origin.x) / this._scale, y: (y * this._density - this._origin.y) / this._scale, distance: 0 };
    }
    const camera = Camera.mainCamera, canvas = this._gl?.canvas as HTMLCanvasElement;
    if (!camera || !canvas?.clientWidth) return null;
    const ray = camera.screenToWorldRay([x, y], canvas.clientWidth, canvas.clientHeight);
    const inverse = mat4.invert(mat4.create(), this.worldMatrix(mat4.create()));
    if (!inverse) return null;
    const move = (p: ArrayLike<number>, w: number) => [0, 1, 2].map((r) => inverse[r] * p[0] + inverse[4 + r] * p[1] + inverse[8 + r] * p[2] + inverse[12 + r] * w);
    const from = move(ray.origin, 1), along = move(ray.direction, 0), t = -from[2] / along[2];
    if (!(t > 0) || !Number.isFinite(t)) return null;
    const at = { x: from[0] + along[0] * t, y: from[1] + along[1] * t, distance: t };
    return at.x >= 0 && at.y >= 0 && at.x <= this.worldSize.x && at.y <= this.worldSize.y ? at : null;
  }

  /** An element's place, as the last frame had it. */
  nodeOf(entity: SceneEntity | null | undefined): UiNode | null {
    return this.nodes.find((n) => n.entity === entity) ?? null;
  }

  /** From units to the world: in the middle of its entity, y up. */
  private worldMatrix(out: mat4): mat4 {
    const k = 1 / this.unitsPerMetre, { x, y } = this.worldSize;
    mat4.translate(out, this.parent.transform.modelMatrix, [(-x / 2) * k, (y / 2) * k, 0]);
    return mat4.scale(out, out, [k, -k, k]);
  }

  private get quads(): QuadRenderer {
    return (this._quads ??= new QuadRenderer(this._gl));
  }

  private place(box: UiBox, width = box.width, height = box.height): void {
    this.width = width;
    this.height = height;
    this.nodes = UiSolver.solve(this.parent, box, !!this.parent.scene?.isRunning);
  }

  /** Every element draws itself, parents first; a list's bars go over what is in it. */
  private paint(): void {
    const painter = (this._painter ??= new UiPainter(this._gl));
    painter.begin(this._scale);
    const open: { node: UiNode; scroll: UiScroll }[] = [];
    const close = (next: UiNode | null) => {
      while (open.length && !UiCanvas.isIn(next, open[open.length - 1].node)) {
        const { node, scroll } = open.pop()!;
        painter.use(node);
        scroll.paintBars(painter, node);
      }
    };
    for (const node of this.nodes) {
      close(node);
      if (node.opacity <= 0) continue;
      const control = node.entity.getBehaviour(UiControl);
      painter.use(node, control?.active ? control.shade : null);
      for (const b of node.entity.behaviours) if (b instanceof UiElement && b.active) b.paint(painter, node);
      const scroll = node.entity.getBehaviour(UiScroll);
      if (scroll?.active) open.push({ node, scroll });
      if (control?.focused) this.focusRing(painter, node);
    }
    close(null);
  }

  private focusRing(painter: UiPainter, node: UiNode): void {
    const gap = 3;
    painter.use(node);
    painter.box({
      x: -gap, y: -gap, width: node.width + gap * 2, height: node.height + gap * 2,
      color: [0, 0, 0, 0], border: 2, borderColor: [1, 1, 1, 0.95], radius: 10,
    });
  }

  private static isIn(node: UiNode | null, ancestor: UiNode): boolean {
    for (let n = node; n; n = n.parent) if (n === ancestor) return true;
    return false;
  }

  // Not the renderers' own: it has no mesh and no shader to save.
  override toJsonObject(): JsonSerializedData {
    return SavedFields.write(this, SAVED, EntityBehaviour.prototype.toJsonObject.call(this));
  }

  override fromJson(json: JsonSerializedData): void {
    EntityBehaviour.prototype.fromJson.call(this, json);
    SavedFields.read(this, SAVED, json);
  }
}
