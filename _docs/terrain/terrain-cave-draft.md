## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| CaveDraft | [src/terrain/terrain-cave-draft.ts](/src/terrain/terrain-cave-draft.ts) |

This component defines the data structures and logic necessary for creating a draft representation of a cave structure before it is permanently applied to the terrain. It manages nodes, edges, and links, allowing an editor to build, modify, and link potential cave systems without immediately altering the persistent terrain data.

This module serves as a core data model and operational service within the terrain generation pipeline. It provides functions to manipulate the draft state, such as [addCaveNode](/src/terrain/terrain-cave-draft.ts) and [removeCaveNode](/src/terrain/terrain-cave-draft.ts), and includes complex geometric functions like [cavePathBetween](/src/terrain/terrain-cave-draft.ts) to simulate how tunnels follow the underlying terrain geometry defined by a [CaveDraftSpace](/src/terrain/terrain-cave-draft.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CaveDraftNode` | Interface | Defines a single node within the cave draft, including its world coordinates (x, z), depth below ground, radius (r), and type (`kind`). |
| `CaveDraftLink` | Interface | Represents a connection from a draft node to a specific node within an already dug `TerrainCave`. |
| `CaveDraft` | Interface | The primary structure holding all components of a draft, including arrays of nodes, edges, links, and metadata like `rough` and `seed`. |
| `CAVE_KIND_DEFAULTS` | Constant | A map providing default radius and depth values for different `CaveNodeKind` types. |
| `CAVE_STEP_DOWN` | Constant | Defines the fixed vertical step distance between successive nodes in a tunnel sequence. |
| `CAVE_MIN_COVER` | Constant | Specifies the minimum amount of rock that must cover a tunnel roof, unless it opens to the surface. |
| `caveRoofOpens` | Function | Determines if a given `CaveDraftNode`'s roof reaches the ground level, based on its kind and depth. |
| `emptyCaveDraft` | Function | Creates a new, initialized `CaveDraft` instance with default parameters. |
| `addCaveNode` | Function | Adds a new node to the draft, intelligently determining its type and depth based on the previously selected node. Returns the index of the new node. |
| `removeCaveNode` | Function | Removes a node from the draft, recalculating and adjusting indices for all affected edges and links. |
| `setCaveNodeKind` | Function | Mutates a node's `kind` and adjusts its depth or radius based on the new type, ensuring structural consistency. |
| `linkCaveDraft` | Function | Establishes a link between the currently selected draft node and a specific node in an existing `TerrainCave`. |
| `CaveDraftSpace` | Interface | Defines the necessary methods for mapping between world coordinates (used in terrain space) and local coordinates (used in the draft space). |
| `caveNodeWorld` | Function | Calculates the absolute world coordinates (x, y, z) for a `CaveDraftNode` based on the provided `CaveDraftSpace`. |
| `cavePathBetween` | Function | Generates an array of intermediate `PathEnd` points between two defined tunnel endpoints, simulating ground-following and meandering behavior. |
| `draftToCave` | Function | Converts a complete `CaveDraft` into a finalized `TerrainCave` structure, including generating 'path' nodes for tunnels and incorporating linked caves. |
| `caveToDraft` | Function | Converts an existing `TerrainCave` into a mutable `CaveDraft`, inferring node kinds and path geometry where necessary. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component relies heavily on geometric interpolation (`cavePathBetween`) to create smooth, ground-following paths between nodes. The conversion functions (`draftToCave` and `caveToDraft`) handle complex state translation, mapping between the abstract draft representation and the concrete `TerrainCave` structure, including merging linked caves.
- **Side Effects:** None. The functions operate purely on input data structures (`CaveDraft`, `TerrainCave`, `CaveDraftSpace`) and return new or mutated copies of these structures.
- **Error Handling:** `removeCaveNode` includes a check (`if (!d.nodes[i]) return;`) to prevent errors when attempting to remove a non-existent index. `linkCaveDraft` checks for invalid selection or existing links before modification.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` (standard JavaScript Math object).
- **Internal:** [./terrain-cave](/src/terrain/terrain-cave.ts)