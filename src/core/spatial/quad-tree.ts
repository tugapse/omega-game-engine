// A quadtree over x and z for things that stay where they are: built at once
// from all of them, then asked which a view sees. Each node keeps the box
// around what it holds (heights too), so whole branches are left out, or taken
// in, with one test.
import { Box, Boxes, Containment } from './box';

/**
 * Represents an item that has an associated bounding box.
 * @interface
 */
export interface Boxed {
  /** The bounding box of the item. */
  readonly box: Box;
}

/**
 * Represents a node within the quadtree structure.
 * @template T The type of item stored in the node, which must extend Boxed.
 * @interface
 */
interface Node<T> {
  /** The bounding box encompassing this node and all its contents. */
  box: Box;
  /** The items directly stored in this node. */
  items: T[];
  /** The child nodes of this node. */
  children: Node<T>[];
}

/** The maximum depth allowed for the quadtree subdivision. */
const MAX_DEPTH = 12;

/**
 * A quadtree structure designed to efficiently store and query static objects
 * based on their spatial location (X and Z coordinates).
 * @template T The type of object stored, which must implement the Boxed interface.
 * @class
 */
export class QuadTree<T extends Boxed> {
  /** The root node of the quadtree, or null if no items are present. */
  private root: Node<T> | null = null;

  /**
   * Constructs the quadtree by building the structure from a provided set of items.
   * @param items The array of items to be stored in the tree.
   * @param leafSize The maximum number of items a leaf node can hold before it is subdivided.
   */
  constructor(items: readonly T[], private readonly leafSize = 4) {
    if (items.length) this.root = this.build([...items], 0);
  }

  /**
   * Gets the bounding box that encompasses all items stored in the quadtree.
   * @returns The root box, or null if the tree is empty.
   */
  get box(): Box | null {
    return this.root?.box ?? null;
  }

  /**
   * Queries the quadtree to find all items that are at least partially visible
   * within the specified viewing frustums.
   * @param views An array of Float32Array, where each array represents the six frustum planes for one view.
   * @param visit A callback function executed for every item found that meets the visibility criteria.
   */
  query(views: readonly Float32Array[], visit: (item: T) => void): void {
    if (this.root && views.length) this.walk(this.root, views, visit);
  }

  /**
   * Recursively traverses the quadtree to perform the visibility query.
   * @param node The current node being examined.
   * @param views The array of viewing frustums to test against.
   * @param visit The callback function to execute when an item is found.
   */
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

  /**
   * Determines the spatial relationship between a box and a set of viewing frustums.
   * @param box The bounding box to test.
   * @param views An array of viewing frustums (planes).
   * @returns True if the box is entirely contained within at least one view, or an array of planes if partially contained by multiple views, or an empty array if not contained by any view.
   */
  private static partly(box: Box, views: readonly Float32Array[]): true | Float32Array[] {
    const some: Float32Array[] = [];
    for (const planes of views) {
      const c = Boxes.contained(planes, box);
      if (c === Containment.Inside) return true;
      if (c === Containment.Partly) some.push(planes);
    }
    return some;
  }

  /**
   * Recursively visits all items within a given node and executes the visitor function.
   * @param node The node whose items are to be visited.
   * @param visit The callback function to execute for each item.
   */
  private static all<T>(node: Node<T>, visit: (item: T) => void): void {
    node.items.forEach(visit);
    for (const child of node.children) QuadTree.all(child, visit);
  }

  /**
   * Recursively builds the quadtree structure from a list of items.
   * @param items The subset of items to build the current node from.
   * @param depth The current recursion depth.
   * @returns The constructed Node for this level of the tree.
   */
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