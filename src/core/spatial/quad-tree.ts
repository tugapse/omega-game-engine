// A quadtree over x and z for things that stay where they are: built at once
// from all of them, then asked which a view sees. Each node keeps the box
// around what it holds (heights too), so whole branches are left out, or taken
// in, with one test.
import { Box, Boxes, Containment } from './box';

/** Something with a place. */
export interface Boxed {
  readonly box: Box;
}

interface Node<T> {
  box: Box;
  items: T[];
  children: Node<T>[];
}

const MAX_DEPTH = 12;

/** A quadtree of things that do not move. */
export class QuadTree<T extends Boxed> {
  private root: Node<T> | null = null;

  /**
   * @param items What it holds.
   * @param leafSize The most things a leaf keeps before it is split.
   */
  constructor(items: readonly T[], private readonly leafSize = 4) {
    if (items.length) this.root = this.build([...items], 0);
  }

  /** The box around everything, or null when it holds nothing. */
  get box(): Box | null {
    return this.root?.box ?? null;
  }

  /**
   * Visits everything at least partly within any of the views, once each.
   * @param views Six frustum planes per view, in the items' space.
   * @param visit Called with each thing found.
   */
  query(views: readonly Float32Array[], visit: (item: T) => void): void {
    if (this.root && views.length) this.walk(this.root, views, visit);
  }

  private walk(node: Node<T>, views: readonly Float32Array[], visit: (item: T) => void): void {
    const near = QuadTree.partly(node.box, views);
    if (near === true) return QuadTree.all(node, visit);
    if (!near.length) return;
    for (const item of node.items) {
      const found = QuadTree.partly(item.box, near);
      if (found === true || found.length) visit(item);
    }
    for (const child of node.children) this.walk(child, near, visit);
  }

  /** True when a view holds the whole box, else the views that hold some of it. */
  private static partly(box: Box, views: readonly Float32Array[]): true | Float32Array[] {
    const some: Float32Array[] = [];
    for (const planes of views) {
      const c = Boxes.contained(planes, box);
      if (c === Containment.Inside) return true;
      if (c === Containment.Partly) some.push(planes);
    }
    return some;
  }

  private static all<T>(node: Node<T>, visit: (item: T) => void): void {
    node.items.forEach(visit);
    for (const child of node.children) QuadTree.all(child, visit);
  }

  private build(items: T[], depth: number): Node<T> {
    const box = Boxes.empty();
    for (const item of items) Boxes.include(box, item.box);
    if (items.length <= this.leafSize || depth >= MAX_DEPTH) return { box, items, children: [] };
    const x = (box[0] + box[3]) / 2, z = (box[2] + box[5]) / 2;
    const quarters: T[][] = [[], [], [], []];
    for (const item of items) {
      const b = item.box;
      quarters[((b[0] + b[3]) / 2 < x ? 0 : 1) + ((b[2] + b[5]) / 2 < z ? 0 : 2)].push(item);
    }
    const filled = quarters.filter((q) => q.length);
    // All in one place: splitting again would not part them.
    if (filled.length === 1) return { box, items, children: [] };
    return { box, items: [], children: filled.map((q) => this.build(q, depth + 1)) };
  }
}
