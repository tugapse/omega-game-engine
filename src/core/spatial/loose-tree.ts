// A quadtree (over x and z) or an octree for things that move. It is loose:
// a node takes things reaching half its size out of it, so one that moves a
// little stays where it is, and nothing is cut by a border. A thing is a
// sphere; it lives in the deepest node big enough for it.
import { Box, Boxes, Containment } from './box';

/**
 * @typedef {object} TreeItem
 * @property {number} x - The x-coordinate of the item's center.
 * @property {number} y - The y-coordinate of the item's center.
 * @property {number} z - The z-coordinate of the item's center.
 * @property {number} radius - The radius of the spherical item.
 * @property {LooseNode<TreeItem> | null} node - Reference to the node where the item is currently stored in the tree.
 */
/**
 * Represents a node within the LooseTree structure.
 * @template T The type of item stored in the tree.
 * @typedef {object} LooseNode
 * @property {number} x - The center x-coordinate of the node's bounding volume.
 * @property {number} y - The center y-coordinate of the node's bounding volume.
 * @property {number} z - The center z-coordinate of the node's bounding volume.
 * @property {number} half - Half the side length of the node's bounding volume.
 * @property {Box} box - The bounding box of the node.
 * @property {LooseNode<T> | null} parent - The parent node in the tree.
 * @property {(LooseNode<T> | null)[]} children - Array of child nodes (4 for quadtree, 8 for octree).
 * @property {Set<T>} items - Set of items contained directly in this node.
 * @property {number} count - Total number of items in this node and all its descendants.
 */

/** No node gets smaller than this (m). */
const SMALLEST = 2;

/**
 * A loose quadtree or octree designed to efficiently store and query moving spherical objects.
 * The "loose" nature allows items to remain in their current node even if they move slightly,
 * preventing unnecessary restructuring due to minor positional changes.
 * @template T An object conforming to the TreeItem interface.
 * @extends {TreeItem}
 */
export class LooseTree<T extends TreeItem> {
  private root: LooseNode<T> | null = null;

  /**
   * Creates an instance of LooseTree.
   * @param {boolean} octree - If true, the tree operates as an octree (3D); otherwise, it operates as a quadtree (2D on XZ plane).
   */
  constructor(readonly octree: boolean) {}

  /**
   * Gets the total number of items currently stored in the tree.
   * @returns {number} The total count of items.
   */
  get size(): number {
    return this.root?.count ?? 0;
  }

  /**
   * Places an item into the tree, ensuring it is correctly positioned and tracked.
   * If the item already exists, it is first removed before being re-inserted.
   * @param {T} item - The item to place in the tree.
   */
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

  /**
   * Removes a specific item from the tree.
   * @param {T} item - The item to remove.
   */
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

  /**
   * Checks if an item remains within the bounds of the node it is currently stored in,
   * considering its radius. This is used to determine if the item "stays" in its current location.
   * @param {T} item - The item to check.
   * @returns {boolean} True if the item is fully contained within its assigned node's bounds.
   */
  stays(item: T): boolean {
    const b = item.node?.box, r = item.radius;
    return !!b && item.x - r >= b[0] && item.y - r >= b[1] && item.z - r >= b[2] && item.x + r <= b[3] && item.y + r <= b[4] && item.z + r <= b[5];
  }

  /**
   * Traverses the tree to find all items that might intersect with the provided viewing frustums.
   * @param {readonly Float32Array[]} views - An array of frustum plane definitions for each view.
   * @param {(item: T) => void} visit - A callback function executed for every item found.
   */
  query(views: readonly Float32Array[], visit: (item: T) => void): void {
    if (this.root && views.length) LooseTree.walk(this.root, views, visit);
  }

  /**
   * Recursively walks the tree, pruning branches that do not intersect with the view frustums.
   * @param {LooseNode<T>} node - The current node being examined.
   * @param {readonly Float32Array[]} views - The view frustum planes.
   * @param {(item: T) => void} visit - The callback function to execute for items.
   * @template T
   * @static
   */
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

  /**
   * Expands the root node if the item cannot be contained within the current root bounds.
   * This ensures the tree structure can accommodate the item's size.
   * @param {T} item - The item that needs to be placed.
   */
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

  /**
   * Determines if an item can be kept in a specific node.
   * An item is kept if its center is within the node's bounds and its radius does not exceed half the node's side length.
   * @param {LooseNode<T>} n - The node to check against.
   * @param {T} item - The item being checked.
   * @returns {boolean} True if the item satisfies the containment criteria for the node.
   */
  private holds(n: LooseNode<T>, item: T): boolean {
    const inside = Math.abs(item.x - n.x) <= n.half && Math.abs(item.z - n.z) <= n.half && (!this.octree || Math.abs(item.y - n.y) <= n.half);
    return inside && item.radius <= n.half;
  }

  /**
   * Finds the appropriate child node for an item based on its center coordinates.
   * If the child node does not exist, it is created.
   * @param {LooseNode<T>} n - The parent node.
   * @param {{ x: number; y: number; z: number }} at - The coordinates of the item's center.
   * @returns {LooseNode<T>} The child node where the item should reside.
   */
  private child(n: LooseNode<T>, at: { x: number; y: number; z: number }): LooseNode<T> {
    const q = this.quarter(n, at), h = n.half / 2;
    return (n.children[q] ??= this.node(n.x + (q & 1 ? h : -h), this.octree ? n.y + (q & 4 ? h : -h) : n.y, n.z + (q & 2 ? h : -h), h, n));
  }

  /**
   * Calculates the index (0-7 for octree, 0-3 for quadtree) corresponding to the item's position relative to the node's center.
   * @param {LooseNode<T>} n - The node defining the spatial division.
   * @param {{ x: number; y: number; z: number }} at - The coordinates of the point being tested.
   * @returns {number} The index of the relevant quadrant/octant.
   */
  private quarter(n: LooseNode<T>, at: { x: number; y: number; z: number }): number {
    return (at.x >= n.x ? 1 : 0) + (at.z >= n.z ? 2 : 0) + (this.octree && at.y >= n.y ? 4 : 0);
  }

  /**
   * Creates a new node instance with defined spatial properties.
   * @param {number} x - The center x-coordinate.
   * @param {number} y - The center y-coordinate.
   * @param {number} z - The center z-coordinate.
   * @param {number} half - Half the side length of the node.
   * @param {LooseNode<T> | null} parent - The parent node.
   * @returns {LooseNode<T>} The newly created node.
   */
  private node(x: number, y: number, z: number, half: number, parent: LooseNode<T> | null): LooseNode<T> {
    const r = half * 2;
    // A quadtree's nodes are as high as what is put in them.
    const box: Box = this.octree ? [x - r, y - r, z - r, x + r, y + r, z + r] : [x - r, Infinity, z - r, x + r, -Infinity, z + r];
    return { x, y, z, half, box, parent, children: new Array(this.octree ? 8 : 4).fill(null), items: new Set(), count: 0 };
  }

  /**
   * Adjusts the bounding box of a node to encompass a given item's vertical extent.
   * This is used during the initial tree growth phase for non-octree structures.
   * @param {Box} box - The bounding box to modify.
   * @param {TreeItem} item - The item whose bounds are used for adjustment.
   * @static
   */
  private static stretch(box: Box, item: TreeItem): void {
    box[1] = Math.min(box[1], item.y - item.radius);
    box[4] = Math.max(box[4], item.y + item.radius);
  }
}