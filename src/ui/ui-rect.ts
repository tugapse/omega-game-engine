// Where an interface element is: its anchors are two corners of its parent, as
// parts of it, and its size and position are measured from them. Lengths are in
// the canvas's units and y goes down, as in a page.
// The entity's own position is not used; its rotation (around z) and its scale
// turn and scale the element about its pivot.
import { UiBehaviour } from './ui-behaviour';

/**
 * Represents a coordinate point within the UI system.
 * @interface
 */
export interface UiPoint {
  x: number;
  y: number;
}
/**
 * Represents a rectangular bounding box.
 * @interface
 */
export interface UiBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Ready-made anchors. */
export type UiAnchor =
  | 'top-left' | 'top' | 'top-right' | 'left' | 'center' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right'
  | 'stretch-top' | 'stretch-bottom' | 'stretch-left' | 'stretch-right' | 'stretch';

const COLUMN: Record<string, number> = { left: 0, right: 1 };
const ROW: Record<string, number> = { top: 0, bottom: 1 };

/**
 * Represents a rectangular UI element whose position and size are defined relative to its parent's anchors.
 * @extends UiBehaviour
 */
export class UiRect extends UiBehaviour {
  /**
   * Creates a new instance of UiRect.
   * @returns {UiRect} A new UiRect instance.
   */
  static override instanciate(): UiRect {
    return new UiRect();
  }

  protected override _className = 'UiRect';

  /** The parent's corner it starts from (0 to 1: from the left, from the top). */
  anchorMin: UiPoint = { x: 0.5, y: 0.5 };
  /** The corner it ends at: another one than `anchorMin` stretches it with the parent. */
  anchorMax: UiPoint = { x: 0.5, y: 0.5 };
  /** The point of the element that is placed, and that it turns about (0 to 1). */
  pivot: UiPoint = { x: 0.5, y: 0.5 };
  /** From the anchor to the pivot. */
  position: UiPoint = { x: 0, y: 0 };
  /** Its size; where it stretches, how much is added to the space between the anchors. */
  size: UiPoint = { x: 160, y: 48 };
  /** As wide as what is in it: its text, its image or its layout. */
  fitWidth = false;
  /** As high as what is in it. */
  fitHeight = false;
  /** In a layout: its part of the space left over (0: none). */
  grow = 0;
  /** In a layout: it stays where its anchors put it. */
  ignoreLayout = false;
  /** Of it and of what is in it. */
  opacity = 1;

  /**
   * Gets the list of fields that are saved when the component is serialized.
   * @returns {readonly string[]} An array of field names to save.
   */
  override get savedFields(): readonly string[] {
    return ['anchorMin', 'anchorMax', 'pivot', 'position', 'size', 'fitWidth', 'fitHeight', 'grow', 'ignoreLayout', 'opacity'];
  }

  /**
   * Checks if the rectangle stretches along a specified axis relative to its parent.
   * @param {('x' | 'y')} axis The axis to check.
   * @returns {boolean} True if the anchors define a stretch along that axis.
   */
  stretches(axis: 'x' | 'y'): boolean {
    return this.anchorMin[axis] !== this.anchorMax[axis];
  }

  /**
   * Calculates the bounding box of this rectangle within its parent, considering fit constraints.
   * @param {number} width The parent's width.
   * @param {number} height The parent's height.
   * @param {Partial<UiPoint>} [fit] Optional values to override the calculated size for fitting content.
   * @returns {UiBox} The calculated bounding box in parent coordinates.
   */
  boxIn(width: number, height: number, fit?: Partial<UiPoint>): UiBox {
    const x = this.along('x', width, fit?.x), y = this.along('y', height, fit?.y);
    return { x: x.start, y: y.start, width: x.length, height: y.length };
  }

  /**
   * Calculates the starting position and total length of the rectangle along a given axis within the parent space.
   * @param {('x' | 'y')} axis The axis of calculation.
   * @param {number} parent The total size of the parent along that axis.
   * @param {number} [fit] Optional size override for fitting content.
   * @returns {{start: number; length: number}} An object containing the starting coordinate and the final length.
   */
  private along(axis: 'x' | 'y', parent: number, fit?: number): { start: number; length: number } {
    const from = this.anchorMin[axis] * parent, span = (this.anchorMax[axis] - this.anchorMin[axis]) * parent;
    const length = Math.max(0, fit ?? span + this.size[axis]), pivot = this.pivot[axis];
    return { start: from + span * pivot + this.position[axis] - length * pivot, length };
  }

  /**
   * Updates the rectangle's anchors to new values while maintaining its current position and size relative to the new anchors.
   * @param {UiPoint} min The new starting corner (anchorMin).
   * @param {UiPoint} max The new ending corner (anchorMax).
   * @param {UiPoint} parent The size of the parent container.
   */
  moveAnchors(min: UiPoint, max: UiPoint, parent: UiPoint): void {
    const box = this.boxIn(parent.x, parent.y);
    this.anchorMin = { ...min };
    this.anchorMax = { ...max };
    this.setBox(box, parent);
  }

  /**
   * Forces the rectangle to fit exactly within a specified bounding box provided by the parent, overriding current anchor/size settings.
   * @param {UiBox} box The target bounding box.
   * @param {UiPoint} parent The size of the parent container.
   */
  setBox(box: UiBox, parent: UiPoint): void {
    const place = (axis: 'x' | 'y', start: number, length: number) => {
      const span = (this.anchorMax[axis] - this.anchorMin[axis]) * parent[axis], pivot = this.pivot[axis];
      this.size[axis] = length - span;
      this.position[axis] = start + length * pivot - this.anchorMin[axis] * parent[axis] - span * pivot;
    };
    place('x', box.x, box.width);
    place('y', box.y, box.height);
  }

  /**
   * Configures the rectangle's anchors and pivot to align with specific UI positions (corners, center, or stretch).
   * @param {UiAnchor} anchor Where to anchor the element.
   * @param {number | UiPoint} [margin=0] Distance from the sides it touches, or a point for margin.
   * @returns {this} Returns the current instance for chaining.
   */
  anchorTo(anchor: UiAnchor, margin: number | UiPoint = 0): this {
    const m = typeof margin === 'number' ? { x: margin, y: margin } : margin;
    const stretch = anchor.startsWith('stretch'), [a, b] = (stretch ? anchor.slice(8) : anchor).split('-');
    const x = COLUMN[a] ?? COLUMN[b ?? ''], y = ROW[a];
    const set = (axis: 'x' | 'y', at: number | undefined) => {
      const full = stretch && at === undefined, p = at ?? 0.5;
      this.anchorMin[axis] = full ? 0 : p;
      this.anchorMax[axis] = full ? 1 : p;
      this.pivot[axis] = p;
      if (full) this.size[axis] = -2 * m[axis];
      this.position[axis] = full ? 0 : (0.5 - p) * 2 * m[axis];
    };
    set('x', x);
    set('y', y);
    return this;
  }
}