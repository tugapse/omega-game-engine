// A quadtree (over x and z) or an octree for things that move. It is loose:
// a node takes things reaching half its size out of it, so one that moves a
// little stays where it is, and nothing is cut by a border. A thing is a
// sphere; it lives in the deepest node big enough for it.
import { Box, Boxes, Containment } from './box';

/** Something kept in a tree. */
export interface TreeItem {
  x: number;
  y: number;
  z: number;
  radius: number;
  /** Where it is kept (the tree's own). */
  node: LooseNode<TreeItem> | null;
}

interface LooseNode<T> {
  x: number;
  y: number;
  z: number;
  /** Half the side of the node proper; things may reach twice as far. */
  half: number;
  box: Box;
  parent: LooseNode<T> | null;
  children: (LooseNode<T> | null)[];
  items: Set<T>;
  /** Things in it and below. */
  count: number;
}

/** No node gets smaller than this (m). */
const SMALLEST = 2;

/** A loose quadtree or octree of moving spheres. */
export class LooseTree<T extends TreeItem> {
  private root: LooseNode<T> | null = null;

  /** @param octree Split by height too, not only over the ground. */
  constructor(readonly octree: boolean) {}

  /** How many things it holds. */
  get size(): number {
    return this.root?.count ?? 0;
  }

  /** Puts a thing in its place, from wherever it was. */
  place(item: T): void {
    this.remove(item);
    while (!this.root || !this.holds(this.root, item)) this.grow(item);
    let node = this.root;
    node.count++;
    while (node.half > SMALLEST && item.radius <= node.half / 2) {
      node = this.child(node, item);
      node.count++;
    }
    node.items.add(item);
    item.node = node as unknown as LooseNode<TreeItem>;
    if (!this.octree) for (let n: LooseNode<T> | null = node; n; n = n.parent) LooseTree.stretch(n.box, item);
  }

  /** Takes a thing out. */
  remove(item: T): void {
    let node = item.node as unknown as LooseNode<T> | null;
    if (!node) return;
    item.node = null;
    node.items.delete(item);
    for (; node; node = node.parent) {
      node.count--;
      const parent: LooseNode<T> | null = node.parent;
      if (!node.count && parent) parent.children[parent.children.indexOf(node)] = null;
    }
    if (!this.root?.count) this.root = null;
  }

  /** Whether a thing that moved is still found where it is kept. */
  stays(item: T): boolean {
    const b = item.node?.box, r = item.radius;
    return !!b && item.x - r >= b[0] && item.y - r >= b[1] && item.z - r >= b[2] && item.x + r <= b[3] && item.y + r <= b[4] && item.z + r <= b[5];
  }

  /**
   * Visits everything that may be in any of the views, once each: all that is
   * in them, and some near them.
   * @param views Six frustum planes per view.
   * @param visit Called with each thing.
   */
  query(views: readonly Float32Array[], visit: (item: T) => void): void {
    if (this.root && views.length) LooseTree.walk(this.root, views, visit);
  }

  private static walk<T>(node: LooseNode<T>, views: readonly Float32Array[], visit: (item: T) => void): void {
    let near = views;
    if (views.length) {
      near = [];
      for (const planes of views) {
        const c = Boxes.contained(planes, node.box);
        if (c === Containment.Inside) {
          near = [];
          break;
        }
        if (c === Containment.Partly) (near as Float32Array[]).push(planes);
        else if (planes === views[views.length - 1] && !near.length) return;
      }
    }
    node.items.forEach(visit);
    for (const child of node.children) if (child) LooseTree.walk(child, near, visit);
  }

  /** Makes the root big enough for a thing, keeping the tree under a bigger one. */
  private grow(item: T): void {
    const old = this.root;
    if (!old) {
      let half = SMALLEST;
      while (half < item.radius * 2) half *= 2;
      this.root = this.node(item.x, item.y, item.z, half, null);
      return;
    }
    const h = old.half, towards = (from: number, to: number) => from + (to >= from ? h : -h);
    const root = this.node(towards(old.x, item.x), this.octree ? towards(old.y, item.y) : old.y, towards(old.z, item.z), h * 2, null);
    root.count = old.count;
    root.children[this.quarter(root, old)] = old;
    if (!this.octree) {
      root.box[1] = old.box[1];
      root.box[4] = old.box[4];
    }
    old.parent = root;
    this.root = root;
  }

  /** Whether a thing can be kept in a node: its middle is in it, and it is not too big. */
  private holds(n: LooseNode<T>, item: T): boolean {
    const inside = Math.abs(item.x - n.x) <= n.half && Math.abs(item.z - n.z) <= n.half && (!this.octree || Math.abs(item.y - n.y) <= n.half);
    return inside && item.radius <= n.half;
  }

  private child(n: LooseNode<T>, at: { x: number; y: number; z: number }): LooseNode<T> {
    const q = this.quarter(n, at), h = n.half / 2;
    return (n.children[q] ??= this.node(n.x + (q & 1 ? h : -h), this.octree ? n.y + (q & 4 ? h : -h) : n.y, n.z + (q & 2 ? h : -h), h, n));
  }

  private quarter(n: LooseNode<T>, at: { x: number; y: number; z: number }): number {
    return (at.x >= n.x ? 1 : 0) + (at.z >= n.z ? 2 : 0) + (this.octree && at.y >= n.y ? 4 : 0);
  }

  private node(x: number, y: number, z: number, half: number, parent: LooseNode<T> | null): LooseNode<T> {
    const r = half * 2;
    // A quadtree's nodes are as high as what is put in them.
    const box: Box = this.octree ? [x - r, y - r, z - r, x + r, y + r, z + r] : [x - r, Infinity, z - r, x + r, -Infinity, z + r];
    return { x, y, z, half, box, parent, children: new Array(this.octree ? 8 : 4).fill(null), items: new Set(), count: 0 };
  }

  private static stretch(box: Box, item: TreeItem): void {
    box[1] = Math.min(box[1], item.y - item.radius);
    box[4] = Math.max(box[4], item.y + item.radius);
  }
}
