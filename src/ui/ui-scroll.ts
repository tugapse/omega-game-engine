// An element whose children are seen through it, and slide: by dragging, with
// the wheel, or with the bar at its side.
import { Color } from '../core/color';
import { UiElement } from './ui-element';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';
import type { UiPoint } from './ui-rect';

/** How fast a thrown list slows down (1/s). */
const FRICTION = 4;

export class UiScroll extends UiElement {
  static override instanciate(): UiScroll {
    return new UiScroll();
  }

  protected override _className = 'UiScroll';
  override blocksPointer = true;

  vertical = true;
  horizontal = false;
  /** Thickness of the bars (0: none). */
  barSize = 4;
  barColor = new Color(1, 1, 1, 0.35);

  /** How far it has slid. */
  offset: UiPoint = { x: 0, y: 0 };
  /** Size of what is in it, as last laid out. */
  content: UiPoint = { x: 0, y: 0 };
  /** Its own size then. */
  view: UiPoint = { x: 0, y: 0 };
  private _speed: UiPoint = { x: 0, y: 0 };

  override get savedFields(): readonly string[] {
    return ['vertical', 'horizontal', 'barSize', 'barColor', 'blocksPointer'];
  }

  /** How far it can slide. */
  get limit(): UiPoint {
    return {
      x: this.horizontal ? Math.max(0, this.content.x - this.view.x) : 0,
      y: this.vertical ? Math.max(0, this.content.y - this.view.y) : 0,
    };
  }

  /** Slides it, up to its ends. Tells whether it moved. */
  scrollBy(x: number, y: number): boolean {
    const { x: lx, y: ly } = this.limit, o = this.offset;
    const nx = Math.min(lx, Math.max(0, o.x + x)), ny = Math.min(ly, Math.max(0, o.y + y));
    const moved = nx !== o.x || ny !== o.y;
    o.x = nx;
    o.y = ny;
    return moved;
  }

  /** Slides it until a box of its content is in sight. */
  reveal(box: { x: number; y: number; width: number; height: number }): void {
    const o = this.offset, v = this.view;
    const need = (at: number, length: number, from: number, room: number) =>
      at < from ? at - from : at + length > from + room ? Math.min(at - from, at + length - from - room) : 0;
    this.scrollBy(need(box.x, box.width, o.x, v.x), need(box.y, box.height, o.y, v.y));
  }

  /** It goes on sliding at this speed (units/s). */
  throw(x: number, y: number): void {
    this._speed = { x, y };
  }

  override update(elapsed: number): void {
    const s = this._speed;
    if (Math.abs(s.x) + Math.abs(s.y) < 1) return;
    if (!this.scrollBy(s.x * elapsed, s.y * elapsed)) this.throw(0, 0);
    const left = Math.exp(-FRICTION * elapsed);
    s.x *= left;
    s.y *= left;
  }

  /** Over what is in it: the canvas calls this after its children. */
  paintBars(painter: UiPainter, node: UiNode): void {
    const limit = this.limit, size = this.barSize, gap = 2;
    if (size <= 0) return;
    const color = this.barColor.toVec4(), radius = size / 2;
    if (limit.y > 0) {
      const length = Math.max(size * 3, (node.height * node.height) / this.content.y), y = (node.height - length) * (this.offset.y / limit.y);
      painter.box({ x: node.width - size - gap, y, width: size, height: length, color, radius });
    }
    if (limit.x > 0) {
      const length = Math.max(size * 3, (node.width * node.width) / this.content.x), x = (node.width - length) * (this.offset.x / limit.x);
      painter.box({ x, y: node.height - size - gap, width: length, height: size, color, radius });
    }
  }

  override paint(): void {}
}
