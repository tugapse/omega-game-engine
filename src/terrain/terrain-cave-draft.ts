// A cave editor's draft: a cave being drawn node by node before it is dug,
// for any editor (the terrain demo, the omega editor). Nodes are kept in world
// x, z and a depth below the ground there, so they follow the ground while the
// draft is open; they become a TerrainCave (in the terrain's space) only when
// applied. A draft can be linked to nodes of caves already dug: applying joins
// them into one cave. No WebGL, tested in Node.
import type { CaveNodeKind, TerrainCave } from './terrain-cave';

/**
 * Represents a single node in the cave draft.
 * @interface
 */
export interface CaveDraftNode {
  /** World X coordinate. */
  x: number;
  /** World Z coordinate. */
  z: number;
  /** Metres below the ground at (x, z) (0 for a mouth). */
  depth: number;
  /** Radius (m). */
  r: number;
  /** The type of the node. */
  kind: CaveNodeKind;
}

/**
 * Represents a link from a draft node to a node of a cave already dug.
 * @interface
 */
export interface CaveDraftLink {
  /** The existing cave this draft is linking to. */
  cave: TerrainCave;
  /** The index of the node in the existing cave. */
  node: number;
  /** The index of the node in the current draft that connects to the existing node. */
  to: number;
}

/**
 * Represents the entire cave draft structure.
 * @interface
 */
export interface CaveDraft {
  /** Array of nodes in the draft. */
  nodes: CaveDraftNode[];
  /** Array of edges connecting node indices. */
  edges: [number, number][];
  /** Roughness factor for the cave generation. */
  rough: number;
  /** Seed used for procedural generation. */
  seed: number;
  /** The index of the node that is currently selected for modification. */
  selected: number;
  /** The cave this draft is editing (replaced when applied), or null for a new one. */
  editing: TerrainCave | null;
  /** Links connecting this draft to existing caves. */
  links: CaveDraftLink[];
}

/**
 * Defines the default radius and depth for each type of cave node.
 * @type {Record<CaveNodeKind, { r: number; depth: number }>}
 */
export const CAVE_KIND_DEFAULTS: Record<CaveNodeKind, { r: number; depth: number }> = {
  entrance: { r: 3, depth: 0 },
  tunnel: { r: 3, depth: 5 },
  chamber: { r: 7, depth: 9 },
};

/** How much deeper each new node goes than the one it comes from (m). */
export const CAVE_STEP_DOWN = 3;
/** Rock kept over a tunnel's roof (m), away from its mouths, so it does not open to the sky. */
export const CAVE_MIN_COVER = 2;

/** Edits the draft of a cave, and turns drafts into caves and back. */
export class CaveDrafts {
  /**
   * Checks if a node's roof comes up to the ground (a mouth's does, on purpose).
   * @param {CaveDraftNode} n The node to check.
   * @returns {boolean} True if the roof opens to the ground.
   */
  static roofOpens(n: CaveDraftNode): boolean {
    return n.kind !== 'entrance' && n.depth < n.r + 0.5;
  }

  /**
   * Creates an empty cave draft.
   * @param {number} [rough=0.5] The initial roughness.
   * @param {number} [seed=1] The initial seed.
   * @returns {CaveDraft} An empty cave draft object.
   */
  static empty(rough = 0.5, seed = 1): CaveDraft {
    return { nodes: [], edges: [], rough, seed, selected: -1, editing: null, links: [] };
  }

  /**
   * Adds a node at world (x, z): the first is a mouth; the others are tunnel
   * joined to the selected node, a bit deeper and as wide (a tunnel's width
   * after a chamber). The new node is selected. Returns its index.
   * @param {CaveDraft} d The draft to modify.
   * @param {number} x The world X coordinate.
   * @param {number} z The world Z coordinate.
   * @returns {number} The index of the newly added node.
   */
  static addNode(d: CaveDraft, x: number, z: number): number {
    const from = d.nodes[d.selected];
    let node: CaveDraftNode;
    if (!from) node = { x, z, ...CAVE_KIND_DEFAULTS[d.nodes.length ? 'tunnel' : 'entrance'], kind: d.nodes.length ? 'tunnel' : 'entrance' };
    else {
      const r = from.kind === 'chamber' ? CAVE_KIND_DEFAULTS.tunnel.r : from.r;
      node = { x, z, depth: Math.max(from.depth + CAVE_STEP_DOWN, r + CAVE_MIN_COVER), r, kind: 'tunnel' };
    }
    d.nodes.push(node);
    const i = d.nodes.length - 1;
    if (from) d.edges.push([d.selected, i]);
    d.selected = i;
    return i;
  }

  /**
   * Removes a node, its tunnels and links; the others keep their order.
   * @param {CaveDraft} d The draft to modify.
   * @param {number} i The index of the node to remove.
   */
  static removeNode(d: CaveDraft, i: number): void {
    if (!d.nodes[i]) return;
    d.nodes.splice(i, 1);
    const shift = (k: number) => (k > i ? k - 1 : k);
    d.edges = d.edges.filter(([a, b]) => a !== i && b !== i).map(([a, b]) => [shift(a), shift(b)] as [number, number]);
    d.links = d.links.filter((l) => l.to !== i).map((l) => ({ ...l, to: shift(l.to) }));
    d.selected = d.nodes.length ? Math.min(i, d.nodes.length - 1) : -1;
  }

  /**
   * Changes a node's kind: a mouth goes to the surface, a chamber grows to a chamber's size.
   * @param {CaveDraft} d The draft to modify.
   * @param {number} i The index of the node to modify.
   * @param {CaveNodeKind} kind The new kind for the node.
   */
  static setNodeKind(d: CaveDraft, i: number, kind: CaveNodeKind): void {
    const n = d.nodes[i];
    if (!n) return;
    n.kind = kind;
    if (kind === 'entrance') n.depth = 0;
    if (kind === 'chamber') n.r = Math.max(n.r, CAVE_KIND_DEFAULTS.chamber.r);
    if (kind !== 'entrance') n.depth = Math.max(n.depth, n.r + CAVE_MIN_COVER);
  }

  /**
   * Links the selected node to a node of a cave already dug (once).
   * @param {CaveDraft} d The draft to modify.
   * @param {TerrainCave} cave The existing cave to link to.
   * @param {number} node The index of the node in the existing cave.
   * @returns {boolean} True if the link was successfully added, false otherwise.
   */
  static link(d: CaveDraft, cave: TerrainCave, node: number): boolean {
    if (d.selected < 0 || cave === d.editing) return false;
    if (d.links.some((l) => l.cave === cave && l.node === node && l.to === d.selected)) return false;
    d.links.push({ cave, node, to: d.selected });
    return true;
  }

  /**
   * Calculates the world position of a draft node, placing it at its specified depth below the ground.
   * @param {CaveDraftNode} n The node.
   * @param {CaveDraftSpace} space The spatial context.
   * @returns {[number, number, number]} The world coordinates [x, y, z].
   */
  static nodeWorld(n: CaveDraftNode, space: CaveDraftSpace): [number, number, number] {
    return [n.x, space.ground(n.x, n.z) - n.depth, n.z];
  }

  /**
   * Generates the intermediate points between two tunnel ends, ensuring the path follows the ground
   * and introduces natural winding variation.
   * @param {PathEnd} a The starting point of the tunnel segment.
   * @param {PathEnd} b The ending point of the tunnel segment.
   * @param {number} wind The wind factor (0 to 1) controlling sideways/upward deviation.
   * @param {number} seed The seed for pseudo-random variation.
   * @returns {PathEnd[]} An array of intermediate points along the path.
   */
  static pathBetween(a: PathEnd, b: PathEnd, wind: number, seed: number): PathEnd[] {
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    const pieces = Math.ceil(len / CAVE_PATH_STEP);
    if (pieces < 2) return [];
    const sx = len ? -dz / len : 0, sz = len ? dx / len : 0;
    const phase = (k: number) => ((Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1) * Math.PI * 2;
    const out: PathEnd[] = [];
    for (let i = 1; i < pieces; i++) {
      const t = i / pieces;
      const r = a.r + (b.r - a.r) * t;
      const envelope = Math.sin(Math.PI * t);
      const side = (Math.sin(Math.PI * 2 * t * 1.3 + phase(1)) * 0.6 + Math.sin(Math.PI * 2 * t * 2.7 + phase(2)) * 0.4) * envelope * wind * r * 0.8;
      const up = Math.sin(Math.PI * 2 * t * 1.9 + phase(3)) * envelope * wind * r * 0.3;
      // Rock over the roof, less only near an end that opens.
      let cover = r + CAVE_MIN_COVER;
      if (a.depth < a.r + 0.5) cover *= Math.min(1, (len * t) / (2 * r));
      if (b.depth < b.r + 0.5) cover *= Math.min(1, (len * (1 - t)) / (2 * r));
      out.push({ x: a.x + dx * t + sx * side, z: a.z + dz * t + sz * side, depth: Math.max(a.depth + (b.depth - a.depth) * t + up, cover, r * 0.5), r });
    }
    return out;
  }

  /**
   * Converts a cave draft into a final TerrainCave structure, including generating path points
   * that follow the terrain.
   * @param {CaveDraft} d The draft to convert.
   * @param {CaveDraftSpace} space The spatial context for terrain following.
   * @returns {{ cave: TerrainCave; replaces: TerrainCave[] }} An object containing the resulting cave and the list of caves it replaces.
   */
  static toCave(d: CaveDraft, space: CaveDraftSpace): { cave: TerrainCave; replaces: TerrainCave[] } {
    const cave: TerrainCave = {
      nodes: d.nodes.map((n) => {
        const [x, y, z] = space.toLocal(...CaveDrafts.nodeWorld(n, space));
        return { x, y, z, r: n.r, kind: n.kind };
      }),
      edges: [],
      rough: d.rough,
      seed: d.seed,
    };
    const pathPoint = (p: PathEnd) => {
      const [x, y, z] = space.toLocal(p.x, space.ground(p.x, p.z) - p.depth, p.z);
      cave.nodes.push({ x, y, z, r: p.r, kind: 'path' });
      return cave.nodes.length - 1;
    };
    let tunnel = 0;
    /** A tunnel from node i to node j through the points that follow the ground. */
    const join = (i: number, a: PathEnd, j: number, b: PathEnd) => {
      let prev = i;
      for (const p of CaveDrafts.pathBetween(a, b, d.rough, d.seed + tunnel * 31)) {
        const k = pathPoint(p);
        cave.edges.push([prev, k]);
        prev = k;
      }
      cave.edges.push([prev, j]);
      tunnel++;
    };
    for (const [a, b] of d.edges) join(a, d.nodes[a], b, d.nodes[b]);
    const replaces: TerrainCave[] = d.editing ? [d.editing] : [];
    const offsets = new Map<TerrainCave, number>();
    for (const l of d.links) {
      let at = offsets.get(l.cave);
      if (at === undefined) {
        at = cave.nodes.length;
        offsets.set(l.cave, at);
        cave.nodes.push(...l.cave.nodes.map((n) => ({ ...n })));
        cave.edges.push(...l.cave.edges.map(([a, b]) => [a + at!, b + at!] as [number, number]));
        replaces.push(l.cave);
      }
      const n = l.cave.nodes[l.node];
      const [wx, wy, wz] = space.toWorld(n.x, n.y, n.z);
      join(l.to, d.nodes[l.to], at + l.node, { x: wx, z: wz, depth: space.ground(wx, wz) - wy, r: n.r });
    }
    return { cave, replaces };
  }

  /**
   * Converts an existing TerrainCave into a CaveDraft, allowing it to be edited.
   * It reconstructs the nodes and tunnels, guessing node kinds where necessary.
   * @param {TerrainCave} cave The existing cave to convert.
   * @param {CaveDraftSpace} space The spatial context for coordinate conversion.
   * @returns {CaveDraft} The resulting editable draft.
   */
  static fromCave(cave: TerrainCave, space: CaveDraftSpace): CaveDraft {
    const keep: number[] = [];
    const index = new Map<number, number>();
    cave.nodes.forEach((n, i) => { if (n.kind !== 'path') { index.set(i, keep.length); keep.push(i); } });
    const narrow = Math.min(...keep.map((i) => cave.nodes[i].r));
    const d = CaveDrafts.empty(cave.rough ?? 0, cave.seed ?? 1);
    d.nodes = keep.map((i) => {
      const n = cave.nodes[i];
      const [x, y, z] = space.toWorld(n.x, n.y, n.z);
      const depth = Math.max(space.ground(x, z) - y, 0);
      const kind: CaveNodeKind = n.kind && n.kind !== 'path' ? n.kind : depth < n.r * 0.5 ? 'entrance' : n.r >= narrow * 2 ? 'chamber' : 'tunnel';
      return { x, z, depth, r: n.r, kind };
    });
    // Each tunnel, from a node through its path points to the next node.
    const around = cave.nodes.map(() => [] as number[]);
    for (const [a, b] of cave.edges) { around[a]?.push(b); around[b]?.push(a); }
    const seen = new Set<string>();
    for (const u of keep) {
      for (const first of around[u]) {
        let prev = u, cur = first, steps = 0;
        while (cave.nodes[cur]?.kind === 'path' && steps++ < cave.nodes.length) {
          const next = around[cur].find((k) => k !== prev);
          if (next === undefined) break;
          prev = cur; cur = next;
        }
        if (!index.has(cur) || cur === u) continue;
        const a = index.get(u)!, b = index.get(cur)!;
        const key = a < b ? `${a},${b}` : `${b},${a}`;
        if (seen.has(key)) continue;
        seen.add(key);
        d.edges.push([a, b]);
      }
    }
    d.editing = cave;
    d.selected = d.nodes.length - 1;
    return d;
  }
}

/**
 * Defines the interface for spatial transformations between world coordinates and local terrain space.
 * @interface
 */
export interface CaveDraftSpace {
  /** Gets the ground height at a given world (x, z) coordinate. */
  ground(x: number, z: number): number;
  /** Converts world coordinates (x, y, z) to local terrain space coordinates. */
  toLocal(x: number, y: number, z: number): [number, number, number];
  /** Converts local terrain space coordinates (x, y, z) to world coordinates. */
  toWorld(x: number, y: number, z: number): [number, number, number];
}

/** Tunnels are cut into pieces at most this long (m), so they follow the ground and wind a little. */
export const CAVE_PATH_STEP = 6;

/**
 * Represents an endpoint for a segment of a tunnel path.
 * @interface
 */
interface PathEnd { x: number; z: number; depth: number; r: number }

