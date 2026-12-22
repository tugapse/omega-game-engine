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

/**
 * @interface UiViewport
 * @description Defines the viewport parameters for a UI canvas, specifying screen dimensions, density, and rendering offsets/scaling.
 */
export interface UiViewport {
  /** The screen's size. */
  width: number;
  /** The screen's height. */
  height: number;
  /** Pixels of the buffer in a CSS pixel. */
  density: number;
  /** Where the screen starts in the drawing buffer (X offset). */
  x: number;
  /** Where the screen starts in the drawing buffer (Y offset). */
  y: number;
  /** Zoom level applied to the viewport. */
  zoom: number;
}

const matrix = mat4.create(), model = mat4.create();

/**
 * @class UiCanvas
 * @description Represents a canvas for drawing user interface elements. It can render either on the screen (UI overlay) or within the 3D world space.
 * It manages the hierarchy of UI nodes, interaction, and rendering pipeline for its contained elements.
 */
export class UiCanvas extends RendererBehaviour {
  /**
   * @static
   * @param {WebGL2RenderingContext} gl The WebGL 2 rendering context.
   * @returns {UiCanvas} A new instance of UiCanvas.
   */
  static override instanciate(gl: WebGL2RenderingContext): UiCanvas {
    return new UiCanvas(gl);
  }

  protected override _className = 'UiCanvas';
  override statsGroup = 'ui';

  /**
   * @property {'screen' | 'world'} mode Determines where the canvas is drawn: 'screen' for overlay, 'world' for 3D space.
   */
  mode: 'screen' | 'world' = 'screen';
  /**
   * @property {number} order Determines the drawing order; higher values are drawn on top.
   */
  order = 0;
  /**
   * @property {'scale' | 'constant'} scaling Defines how units map to pixels: 'scale' adapts to screen size, 'constant' uses fixed CSS pixels.
   */
  scaling: 'scale' | 'constant' = 'scale';
  /**
   * @property {UiPoint} reference The reference resolution used for scaling calculations.
   */
  reference: UiPoint = { x: 1280, y: 720 };
  /**
   * @property {number} match Scaling factor applied when matching width/height (0.0 to 1.0).
   */
  match = 0.5;
  /**
   * @property {boolean} safeArea If true, elements are constrained by device safe areas (e.g., notches).
   */
  safeArea = true;
  /**
   * @property {boolean} modal If true, the canvas captures all input events, preventing interaction with elements beneath it.
   */
  modal = false;
  /**
   * @property {UiPoint} worldSize The dimensions of the canvas when operating in 'world' mode, specified in world units.
   */
  worldSize: UiPoint = { x: 400, y: 200 };
  /**
   * @property {number} unitsPerMetre Conversion factor from world units to meters.
   */
  unitsPerMetre = 200;

  /**
   * @property {UiNode[]} nodes The collection of UI nodes managed by this canvas, ordered for drawing.
   */
  nodes: UiNode[] = [];
  /**
   * @property {number} width The calculated width of the canvas in its current coordinate system.
   */
  width = 0;
  /**
   * @property {number} height The calculated height of the canvas in its current coordinate system.
   */
  height = 0;
  /**
   * @property {UiTweens} tweens Manages all active animations for the canvas elements.
   */
  readonly tweens = new UiTweens();

  /**
   * @private
   * @property {number} _scale The current scaling factor (pixels per unit).
   */
  private _scale = 1;
  /**
   * @private
   * @property {UiPoint} _origin The origin point (x, y) in the drawing buffer.
   */
  private _origin: UiPoint = { x: 0, y: 0 };
  /**
   * @private
   * @property {number} _density The pixel density of the rendering buffer.
   */
  private _density = 1;
  /**
   * @private
   * @property {UiPainter | null} _painter The painter responsible for batching and drawing UI elements.
   */
  private _painter: UiPainter | null = null;
  /**
   * @private
   * @property {QuadRenderer | null} _quads The renderer responsible for drawing the batched UI geometry.
   */
  private _quads: QuadRenderer | null = null;

  /**
   * @constructor
   * @param {WebGL2RenderingContext} gl The WebGL 2 context required for rendering.
   */
  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    this.renderLayer = RenderLayer.TRANSPARENT;
    this.castShadows = false;
  }

  /**
   * @static
   * @param {SceneEntity | null | undefined} entity The entity to search for the canvas within.
   * @returns {UiCanvas | null} The UiCanvas instance found, or null if none exists in the entity's hierarchy.
   */
  static of(entity: SceneEntity | null | undefined): UiCanvas | null {
    for (let t = entity?.transform ?? null; t; t = t.parent) {
      const canvas = t.parentEntity?.getBehaviour(UiCanvas);
      if (canvas) return canvas;
    }
    return null;
  }

  /**
   * @getter shown
   * @description Returns true if the canvas is active and its parent entity is active and visible.
   * @returns {boolean} True if the canvas is shown.
   */
  get shown(): boolean {
    return this.active && !!this.parent?.active && this.parent.show;
  }

  /**
   * @getter serializesMesh
   * @description Indicates whether this canvas should be serialized as a mesh.
   * @returns {boolean} Always false for UI canvases.
   */
  override get serializesMesh(): boolean {
    return false;
  }

  /**
   * @getter isEmpty
   * @description Checks if the canvas is purely a screen overlay (i.e., not operating in world mode).
   * @returns {boolean} True if the mode is not 'world'.
   */
  override get isEmpty(): boolean {
    return this.mode !== 'world';
  }

  /**
   * @getter trianglesDrawn
   * @description Returns the total number of triangles drawn by the canvas's painter batch.
   * @returns {number} The count of triangles drawn.
   */
  override get trianglesDrawn(): number {
    return (this._painter?.batch.count ?? 0) * 2;
  }

  /**
   * @override initialize
   * @description Initializes the canvas, registering itself with the UI interaction system.
   * @returns {boolean} True if initialization was successful.
   */
  override initialize(): boolean {
    UiInteraction.add(this);
    return super.initialize();
  }

  /**
   * @override update
   * @description Updates the canvas state, including tweens and UI interactions.
   * @param {number} elapsed The time elapsed since the last update in seconds.
   */
  override update(elapsed: number): void {
    super.update(elapsed);
    this.tweens.update(elapsed);
    UiInteraction.update(this, elapsed);
  }

  /**
   * @override destroy
   * @description Cleans up resources associated with the canvas, such as the quad renderer.
   */
  override destroy(): void {
    UiInteraction.remove(this);
    this._quads?.dispose();
    this._quads = null;
    super.destroy();
  }

  /**
   * @override worldBounds
   * @description Calculates the bounding sphere for the canvas when it is in 'world' mode.
   * @param {Sphere} out The sphere object to populate with bounds.
   * @returns {boolean} True if the canvas has world bounds, false otherwise.
   */
  override worldBounds(out: Sphere): boolean {
    if (!this.parent || this.mode !== 'world') return false;
    const m = this.parent.transform.modelMatrix;
    const scale = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6])) / this.unitsPerMetre;
    vec3.set(out.center, m[12], m[13], m[14]);
    out.radius = (Math.hypot(this.worldSize.x, this.worldSize.y) / 2) * scale;
    return true;
  }

  /**
   * @override draw
   * @description Draws the canvas when operating in 'world' mode, projecting it into the 3D scene.
   */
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
   * @description Draws the canvas on the screen buffer. Assumes the frame buffer and viewport are already configured.
   * @param {UiViewport} view The viewport defining the screen area.
   * @param {number} width The width of the drawing buffer in pixels.
   * @param {number} height The height of the drawing buffer in pixels.
   * @returns {number} The number of draw calls made.
   */
  drawScreen(view: UiViewport, width: number, height: number): number {
    this.fit(view);
    this.paint();
    const s = this._scale, { x, y } = this._origin;
    mat4.set(matrix, (2 * s) / width, 0, 0, 0, 0, (-2 * s) / height, 0, 0, 0, 0, 1, 0, (2 * x) / width - 1, 1 - (2 * y) / height, 0, 1);
    return this.quads.draw(this._painter!.batch, matrix);
  }

  /**
   * @getter onScreen
   * @description Returns the affine matrix required to transform from UI units to screen pixels, based on the last screen draw.
   * @returns {AffineMatrix} The transformation matrix.
   */
  get onScreen(): AffineMatrix {
    return [this._scale, 0, 0, this._scale, this._origin.x, this._origin.y];
  }

  /**
   * @description Calculates the canvas size in units and positions its elements for screen rendering based on the provided viewport.
   * @param {UiViewport} view The viewport defining the screen constraints.
   */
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

  /**
   * @static
   * @description Calculates the scaling factor (CSS pixels per unit) based on the canvas's reference size and the target screen dimensions.
   * @param {Pick<UiCanvas, 'scaling' | 'reference' | 'match'>} canvas The canvas instance providing scaling parameters.
   * @param {number} width The target width of the screen buffer.
   * @param {number} height The target height of the screen buffer.
   * @returns {number} The calculated scale factor.
   */
  static scaleFor(canvas: Pick<UiCanvas, 'scaling' | 'reference' | 'match'>, width: number, height: number): number {
    if (canvas.scaling === 'constant' || !(width > 0) || !(height > 0)) return 1;
    const x = Math.log2(width / Math.max(1, canvas.reference.x)), y = Math.log2(height / Math.max(1, canvas.reference.y));
    return 2 ** (x + (y - x) * canvas.match);
  }

  /**
   * @description Converts screen coordinates (CSS pixels) to world coordinates, or null if the point is outside the canvas bounds or cannot be calculated.
   * @param {number} x The X coordinate in CSS pixels from the left of the game's picture.
   * @param {number} y The Y coordinate in CSS pixels from its top.
   * @returns {(UiPoint & { distance: number }) | null} The point in world units, including distance, or null.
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

  /**
   * @description Finds the UINode associated with a given entity within this canvas's node list.
   * @param {SceneEntity | null | undefined} entity The entity to check for an associated node.
   * @returns {UiNode | null} The found UiNode, or null if no node exists for that entity.
   */
  nodeOf(entity: SceneEntity | null | undefined): UiNode | null {
    return this.nodes.find((n) => n.entity === entity) ?? null;
  }

  /**
   * @private
   * @description Calculates the world transformation matrix for the canvas, placing it relative to its parent entity's transform.
   * @param {mat4} out The matrix to store the result.
   * @returns {mat4} The calculated world matrix.
   */
  private worldMatrix(out: mat4): mat4 {
    const k = 1 / this.unitsPerMetre, { x, y } = this.worldSize;
    mat4.translate(out, this.parent.transform.modelMatrix, [(-x / 2) * k, (y / 2) * k, 0]);
    return mat4.scale(out, out, [k, -k, k]);
  }

  /**
   * @private
   * @property {QuadRenderer} quads Lazily initializes and returns the QuadRenderer instance.
   * @returns {QuadRenderer} The initialized QuadRenderer.
   */
  private get quads(): QuadRenderer {
    return (this._quads ??= new QuadRenderer(this._gl));
  }

  /**
   * @private
   * @description Solves the layout constraints for all nodes within the canvas based on the provided bounding box.
   * @param {UiSceneEntity} parent The parent entity context.
   * @param {UiBox} box The bounding box constraints for the canvas.
   * @param {boolean} isRunning Whether the scene is currently running.
   */
  private place(box: UiBox, width = box.width, height = box.height): void {
    this.width = width;
    this.height = height;
    this.nodes = UiSolver.solve(this.parent, box, !!this.parent.scene?.isRunning);
  }

  /**
   * @private
   * @description Executes the painting process: iterates through nodes, handles scrolling, and draws elements using the painter.
   */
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

  /**
   * @private
   * @description Draws a visual focus ring around a node if it is currently focused.
   * @param {UiPainter} painter The active painter instance.
   * @param {UiNode} node The node to draw the ring around.
   */
  private focusRing(painter: UiPainter, node: UiNode): void {
    const gap = 3;
    painter.use(node);
    painter.box({
      x: -gap, y: -gap, width: node.width + gap * 2, height: node.height + gap * 2,
      color: [0, 0, 0, 0], border: 2, borderColor: [1, 1, 1, 0.95], radius: 10,
    });
  }

  /**
   * @private
   * @static
   * @description Checks if a given node is a descendant of a specified ancestor node.
   * @param {UiNode | null} node The node to check.
   * @param {UiNode} ancestor The potential ancestor node.
   * @returns {boolean} True if the node is the ancestor or one of its children.
   */
  private static isIn(node: UiNode | null, ancestor: UiNode): boolean {
    for (let n = node; n; n = n.parent) if (n === ancestor) return true;
    return false;
  }

  /**
   * @override toJsonObject
   * @description Serializes the canvas state, including saved fields, into a JSON structure.
   * @returns {JsonSerializedData} The serialized data object.
   */
  override toJsonObject(): JsonSerializedData {
    return SavedFields.write(this, SAVED, EntityBehaviour.prototype.toJsonObject.call(this));
  }

  /**
   * @override fromJson
   * @description Deserializes the canvas state from a JSON structure, restoring saved fields.
   * @param {JsonSerializedData} json The JSON data to read from.
   */
  override fromJson(json: JsonSerializedData): void {
    EntityBehaviour.prototype.fromJson.call(this, json);
    SavedFields.read(this, SAVED, json);
  }
}