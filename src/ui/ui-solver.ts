// Turns a canvas's tree of rectangles into places: each element after the one
// it is in, in the order they are drawn.
import { Affine, AffineMatrix } from '../core/quads/affine';
import { NO_CLIP, QuadClip } from '../core/quads/quad-batch';
import type { Transform } from '../core/transform';
import type { SceneEntity } from '../entities/entity';
import { UiAppear } from './ui-appear';
import { UiControl } from './ui-control';
import { UiElement } from './ui-element';
import { UiLayout, UiLayoutItem } from './ui-layout';
import type { UiNode } from './ui-node';
import { UiBox, UiPoint, UiRect } from './ui-rect';
import { UiScroll } from './ui-scroll';

/**
 * @interface Child
 * @description Represents a child element within the UI tree, linking an entity to its bounding rectangle.
 */
interface Child { entity: SceneEntity; rect: UiRect }

/**
 * @interface Place
 * @description Defines the final calculated placement and rendering properties for a UI element.
 */
interface Place { width: number; height: number; matrix: AffineMatrix; clip: QuadClip; opacity: number; node: UiNode | null }

/**
 * @class UiSolver
 * @description Solves the layout and positioning of UI elements within a canvas hierarchy.
 * It traverses the entity tree, calculates bounding boxes, applies layout rules, and determines rendering properties.
 */
export class UiSolver {
  /** Frames drawn, shown canvases or not: how it is known that something was hidden meanwhile. */
  static frame = 0;
  private readonly nodes: UiNode[] = [];

  /**
   * @constructor
   * @param {number} time - The current time in seconds.
   * @param {boolean} running - Whether the scene is currently running.
   */
  private constructor(private readonly time: number, private readonly running: boolean) {}

  /**
   * Places the elements of a canvas.
   * @param {SceneEntity} root - The canvas's entity.
   * @param {UiBox} box - The canvas's size and, with a safe area, where it starts.
   * @param {boolean} running - The scene is running: what appears does so over time.
   * @returns {UiNode[]} An array of calculated UI nodes for rendering.
   */
  static solve(root: SceneEntity, box: UiBox, running: boolean): UiNode[] {
    const solver = new UiSolver(performance.now() / 1000, running);
    solver.children(root, {
      width: box.width, height: box.height, matrix: [1, 0, 0, 1, box.x, box.y], clip: NO_CLIP, opacity: 1, node: null,
    });
    return solver.nodes;
  }

  /**
   * The elements right under an entity. One without a rectangle only groups: its children count as its parent's.
   * @param {Transform} transform - The transform of the current entity.
   * @param {Child[]} [out=[]] - Accumulator for the children found.
   * @returns {Child[]} An array of children that have an active rectangle.
   */
  private static childrenOf(transform: Transform, out: Child[] = []): Child[] {
    for (const child of transform.children) {
      const entity = child.parentEntity;
      if (!entity?.active || !entity.show) continue;
      const rect = entity.getBehaviour(UiRect);
      if (rect?.active) out.push({ entity, rect });
      else UiSolver.childrenOf(child, out);
    }
    return out;
  }

  /**
   * Recursively processes an entity and its children to determine their final placement (Place).
   * @param {SceneEntity} entity - The entity being processed.
   * @param {Place} place - The calculated placement inherited from the parent.
   * @private
   */
  private children(entity: SceneEntity, place: Place): void {
    const children = UiSolver.childrenOf(entity.transform);
    const layout = entity.getBehaviour(UiLayout), scroll = entity.getBehaviour(UiScroll);
    const { width, height } = place;
    const boxes = new Map<Child, UiBox>();
    let content: UiPoint = { x: 0, y: 0 };
    const reach = (box: UiBox) => {
      content = { x: Math.max(content.x, box.x + box.width), y: Math.max(content.y, box.y + box.height) };
    };
    if (layout?.active) {
      const inside = children.filter((c) => !c.rect.ignoreLayout);
      const items = inside.map((c) => this.item(c, layout, width, height));
      content = layout.contentSize(items, width);
      const room = { x: scroll?.horizontal ? Math.max(width, content.x) : width, y: scroll?.vertical ? Math.max(height, content.y) : height };
      layout.arrange(items, room.x, room.y).forEach((box, i) => boxes.set(inside[i], box));
    }
    for (const child of children) {
      if (boxes.has(child)) continue;
      const box = child.rect.boxIn(width, height, this.fit(child, width, height));
      boxes.set(child, box);
      if (!child.rect.ignoreLayout) reach(box);
    }
    let { matrix, clip } = place;
    if (scroll?.active) {
      scroll.content = content;
      scroll.view = { x: width, y: height };
      scroll.scrollBy(0, 0);
      const b = Affine.bounds(matrix, width, height);
      clip = [Math.max(clip[0], b[0]), Math.max(clip[1], b[1]), Math.min(clip[2], b[2]), Math.min(clip[3], b[3])];
      matrix = Affine.multiply(matrix, [1, 0, 0, 1, -scroll.offset.x, -scroll.offset.y]);
    }
    for (const child of children) this.node(child, boxes.get(child)!, { ...place, matrix, clip }, !!layout?.active && !child.rect.ignoreLayout);
  }

  /**
   * Creates a UiNode from a Child, applying transformations and layout results.
   * @param {Child} child - The child element to process.
   * @param {UiBox} box - The calculated bounding box for the child.
   * @param {Place} place - The placement context inherited from the parent.
   * @param {boolean} inLayout - Whether the child was placed via a layout manager.
   * @private
   */
  private node({ entity, rect }: Child, box: UiBox, place: Place, inLayout: boolean): void {
    const t = entity.transform, scale = t.localScale, { pivot } = rect;
    const come = this.running ? entity.getBehaviour(UiAppear)?.at(this.time, UiSolver.frame) : null;
    const px = box.width * pivot.x, py = box.height * pivot.y, s = come?.scale ?? 1;
    const own = Affine.about(box.x + px + (come?.x ?? 0), box.y + py + (come?.y ?? 0), t.localRotation[2], scale[0] * s, scale[1] * s, px, py);
    const control = entity.getBehaviour(UiControl);
    const opacity = place.opacity * rect.opacity * (come?.opacity ?? 1) * (control && !control.interactable ? control.disabledOpacity : 1);
    const node: UiNode = {
      entity, rect, parent: place.node, x: box.x, y: box.y, width: box.width, height: box.height,
      matrix: Affine.multiply(place.matrix, own), space: place.matrix, room: { x: place.width, y: place.height }, inLayout, clip: place.clip, opacity,
    };
    this.nodes.push(node);
    this.children(entity, { width: box.width, height: box.height, matrix: node.matrix, clip: place.clip, opacity, node });
  }

  /**
   * Determines the final size of an element based on its fit constraints within a parent area.
   * @param {Child} child - The child element.
   * @param {number} parentWidth - The width of the parent container.
   * @param {number} parentHeight - The height of the parent container.
   * @returns {Partial<UiPoint> | undefined} The calculated size adjustments, or undefined if no constraints are set.
   * @private
   */
  private fit({ entity, rect }: Child, parentWidth: number, parentHeight: number): Partial<UiPoint> | undefined {
    if (!rect.fitWidth && !rect.fitHeight) return undefined;
    const width = rect.fitWidth ? undefined : rect.boxIn(parentWidth, parentHeight).width;
    const own = this.natural(entity, width);
    return own ? { x: rect.fitWidth ? own.x : undefined, y: rect.fitHeight ? own.y : undefined } : undefined;
  }

  /**
   * Calculates the natural size of an entity based on its content and layout constraints.
   * @param {SceneEntity} entity - The entity whose natural size is being queried.
   * @param {number | undefined} width - The available width constraint, or undefined for infinite.
   * @returns {UiPoint | null} The calculated natural size, or null if no size can be determined.
   * @private
   */
  private natural(entity: SceneEntity, width: number | undefined): UiPoint | null {
    let size: UiPoint | null = null;
    const atLeast = (s: UiPoint | null) => {
      if (s) size = { x: Math.max(size?.x ?? 0, s.x), y: Math.max(size?.y ?? 0, s.y) };
    };
    for (const b of entity.behaviours) if (b instanceof UiElement && b.active) atLeast(b.fitSize(width));
    const layout = entity.getBehaviour(UiLayout);
    if (layout?.active) {
      const inside = UiSolver.childrenOf(entity.transform).filter((c) => !c.rect.ignoreLayout);
      const w = width ?? Infinity;
      atLeast(layout.contentSize(inside.map((c) => this.item(c, layout, w, 0)), w === Infinity ? 1e6 : w));
    }
    return size;
  }

  /**
   * Calculates the size of a child element within a layout context, ignoring anchor constraints.
   * @param {Child} child - The child element.
   * @param {UiLayout} layout - The layout manager applied to the parent.
   * @param {number} width - The available width for the layout pass.
   * @param {number} height - The available height for the layout pass.
   * @returns {UiLayoutItem} The calculated layout item structure.
   * @private
   */
  private item(child: Child, layout: UiLayout, width: number, height: number): UiLayoutItem {
    const { rect } = child, p = layout.padding, filled = layout.align === 'stretch';
    let w = rect.size.x, h = rect.size.y;
    // A text as high as its lines needs to know how wide it will be.
    if (filled && layout.direction === 'column' && Number.isFinite(width)) w = Math.max(0, width - p.left - p.right);
    if (filled && layout.direction === 'row' && height) h = Math.max(0, height - p.top - p.bottom);
    if (rect.fitWidth || rect.fitHeight) {
      const own = this.natural(child.entity, rect.fitWidth ? undefined : w);
      if (own && rect.fitWidth) w = own.x;
      if (own && rect.fitHeight) h = own.y;
    }
    return { width: Math.max(0, w), height: Math.max(0, h), grow: rect.grow };
  }
}