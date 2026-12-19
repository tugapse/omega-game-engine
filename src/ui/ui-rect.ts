// Where an interface element is: its anchors are two corners of its parent, as
// parts of it, and its size and position are measured from them. Lengths are in
// the canvas's units and y goes down, as in a page.
// The entity's own position is not used; its rotation (around z) and its scale
// turn and scale the element about its pivot.
import { UiBehaviour } from './ui-behaviour';

export interface UiPoint {
  x: number;
  y: number;
}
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

export class UiRect extends UiBehaviour {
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

  override get savedFields(): readonly string[] {
    return ['anchorMin', 'anchorMax', 'pivot', 'position', 'size', 'fitWidth', 'fitHeight', 'grow', 'ignoreLayout', 'opacity'];
  }

  /** Whether it grows with its parent along an axis. */
  stretches(axis: 'x' | 'y'): boolean {
    return this.anchorMin[axis] !== this.anchorMax[axis];
  }

  /**
   * Its box in its parent's.
   * @param width The parent's width.
   * @param height The parent's height.
   * @param fit Its own size, for the sides that fit what is in it.
   */
  boxIn(width: number, height: number, fit?: Partial<UiPoint>): UiBox {
    const x = this.along('x', width, fit?.x), y = this.along('y', height, fit?.y);
    return { x: x.start, y: y.start, width: x.length, height: y.length };
  }

  private along(axis: 'x' | 'y', parent: number, fit?: number): { start: number; length: number } {
    const from = this.anchorMin[axis] * parent, span = (this.anchorMax[axis] - this.anchorMin[axis]) * parent;
    const length = Math.max(0, fit ?? span + this.size[axis]), pivot = this.pivot[axis];
    return { start: from + span * pivot + this.position[axis] - length * pivot, length };
  }

  /**
   * Gives it new anchors without moving it.
   * @param min The first corner.
   * @param max The second one.
   * @param parent The parent's size.
   */
  moveAnchors(min: UiPoint, max: UiPoint, parent: UiPoint): void {
    const box = this.boxIn(parent.x, parent.y);
    this.anchorMin = { ...min };
    this.anchorMax = { ...max };
    this.setBox(box, parent);
  }

  /**
   * Puts it in a box of its parent, whatever its anchors.
   * @param box The box.
   * @param parent The parent's size.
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
   * Anchors it to a side, a corner, the centre, or stretched, with its pivot there.
   * @param anchor Where.
   * @param margin Distance from the sides it touches.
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
