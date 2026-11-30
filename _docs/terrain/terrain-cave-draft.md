## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| CaveDraft | [src/terrain/terrain-cave-draft.ts](/src/terrain/terrain-cave-draft.ts) |

This component defines the data structures and logic necessary to create a draft representation of a cave structure before it is finalized and applied to the main terrain. It allows for iterative editing, linking, and modification of cave geometry by manipulating nodes and edges in a temporary, draft state.

It serves as a core data model and service layer component within the terrain generation pipeline. It interfaces with the [TerrainCave](/src/terrain/terrain-cave.md) structure to manage both new, isolated cave drafts and drafts that are modifying existing cave structures via linking.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CaveDraftNode` | Interface | Defines a single point (node) in the cave draft, including its world coordinates (x, z), depth, radius, and type (`kind`). |
| `CaveDraftLink` | Interface | Represents a connection between a draft node and a specific node within an already dug [TerrainCave](/src/terrain/terrain-cave.md). |
| `CaveDraft` | Interface | The primary container object holding all nodes, edges, configuration parameters (`rough`, `seed`), and links for a cave draft. |
| `CAVE_KIND_DEFAULTS` | Constant | A map providing default radius and depth values for different `CaveNodeKind` types. |
| `CAVE_STEP_DOWN` | Constant | Defines the fixed vertical distance increase for subsequent tunnel nodes. |
| `CAVE_MIN_COVER` | Constant | Defines the minimum amount of rock cover required over a tunnel roof, away from openings. |
| `caveRoofOpens` | Function | Determines if a specific `CaveDraftNode`'s roof reaches the ground level, based on its kind and depth. |
| `emptyCaveDraft` | Function | Constructs a new, empty `CaveDraft` instance with optional initial roughness and seed values. |
| `addCaveNode` | Function | Adds a new node to the draft, intelligently determining its type and depth based on the previously selected node. Returns the index of the new node. |
| `removeCaveNode` | Function | Removes a node at a specified index, updating all dependent edges and links accordingly. |
| `setCaveNodeKind` | Function | Changes the `kind` of an existing node, adjusting its depth and radius based on the new type. |
| `linkCaveDraft` | Function | Establishes a link from the currently selected draft node to a specific node within an external [TerrainCave](/src/terrain/terrain-cave.md). |
| `CaveDraftSpace` | Interface | Defines the necessary spatial query methods (`ground`, `toLocal`, `toWorld`) required to translate between world coordinates and the cave draft's local coordinate system. |
| `caveNodeWorld` | Function | Calculates the 3D world position of a `CaveDraftNode` by querying the provided `CaveDraftSpace` for the ground height at its (x, z) location. |
| `CAVE_PATH_STEP` | Constant | Defines the maximum distance between calculated points along a tunnel path segment. |
| `PathEnd` | Interface | A helper structure defining the start/end points for calculating intermediate points along a tunnel segment. |
| `cavePathBetween` | Function | Generates an array of intermediate `PathEnd` points between two defined tunnel ends, simulating the path following the ground and introducing controlled randomness (`wind`). |
| `draftToCave` | Function | Converts a complete `CaveDraft` into a final, immutable [TerrainCave](/src/terrain/terrain-cave.md) structure, including generating path segments for tunnels and integrating linked caves. |
| `caveToDraft` | Function | Converts an existing [TerrainCave](/src/terrain/terrain-cave.md) into a mutable `CaveDraft`, inferring node kinds and preparing the structure for editing. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component implements complex geometric pathfinding (`cavePathBetween`) to ensure tunnels follow the terrain's ground level while maintaining structural integrity (minimum cover). It manages state transitions between the mutable `CaveDraft` and the immutable `TerrainCave` using conversion functions (`draftToCave`, `caveToDraft`). Node addition is procedural, building tunnels sequentially from a selected point.
- **Side Effects:** None. All operations are pure functions or mutate the provided `CaveDraft` object in place, without interacting with external systems like I/O or networking.
- **Error Handling:** Functions like `removeCaveNode` include checks (`if (!d.nodes[i]) return;`) to gracefully handle invalid indices. `linkCaveDraft` checks for invalid selection or existing links to prevent redundant operations.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` (for trigonometric and hyperbolic functions).
- **Internal:** [./terrain-cave](/src/terrain/terrain-cave.md)