## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainCave | [src/terrain/terrain-cave.ts](/src/terrain/terrain-cave.ts) |

This component defines the data structures and algorithms necessary to represent and calculate the geometry of caves carved through a terrain. It models a cave as a graph of nodes (points with radii) and edges (tunnels between nodes), where the air carved out is the union of shapes derived from these nodes and edges. The primary responsibility is to generate the surface mesh representing the rock surrounding this carved air.

This code serves as a core geometry generation service within the terrain pipeline. It takes a `TerrainGrid` and a `TerrainCave` definition to produce a `CaveMesh`, which is used for rendering the rock surfaces. It interacts heavily with the `TerrainGrid` to determine ground height and hole locations, and it relies on mathematical functions like `caveDistance` to define the boundary between rock and air.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CaveNode` | Interface | Defines a point within a cave, including its spatial coordinates (x, y, z) and radius (r). |
| `CaveNodeKind` | Type | Enumerates the semantic type of a cave node: 'entrance', 'tunnel', or 'chamber'. |
| `TerrainCave` | Interface | Represents a complete cave structure, containing an array of `nodes`, an array of `edges` (node index pairs), and optional roughness/seed parameters. |
| `CaveBox` | Type | A tuple defining an axis-aligned bounding box: [min x, min y, min z, max x, max y, max z]. |
| `caveHoles` | Function | Determines the holes a set of caves makes in a specific chunk of the terrain, returning a mask indicating fully open (1) or partially open (2) cells. |
| `caveShapes` | Function | Extracts the necessary geometric parameters (node endpoints, blend group, noise seeds) for the ground shader to cut out cave air from hole edges. |
| `groundChecksum` | Function | Calculates a checksum based on the terrain heights within a given bounding box, used to detect when a cave needs recalculation. |
| `pitCave` | Function | Constructs a simple `TerrainCave` representing a vertical pit shaft at a given location. |
| `caveBounds` | Function | Calculates the bounding box (`CaveBox`) that encloses all the geometry of a given `TerrainCave`. |
| `boxesMeetXZ` | Function | Checks if two `CaveBox` structures overlap in the X and Z dimensions, ignoring height (Y). |
| `caveDistance` | Function | Calculates the signed distance from a point (x, y, z) to the cave's air volume. Negative values indicate the point is inside the air. |
| `caveMesh` | Function | Generates the final `CaveMesh` (positions, normals, uvs, indices) representing the rock surface surrounding the cave, based on the terrain grid. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component relies on several geometric primitives: `capsule` calculates the distance to a tunnel segment, and `smoothMin` blends distances. `caveDistance` aggregates these distances, incorporating roughness and mouth effects based on the point's depth relative to the ground. `caveMesh` uses a marching cubes-like approach on a grid derived from the `caveDistance` field to extract the surface geometry, while `caveHoles` analyzes cell states based on air presence.
- **Side Effects:** None. The functions perform mathematical calculations and data structure construction based on input parameters.
- **Error Handling:** Fallbacks are used extensively, such as defaulting `cave.rough` to 0 or using `Infinity` initialization in `caveBounds`. The `caveMesh` function handles potential division by zero or invalid geometry by checking for vertex existence (`remap[i] < 0`).

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` object functions (e.g., `Math.min`, `Math.max`, `Math.hypot`).
- **Internal:** [src/terrain/terrain-data.ts](/src/terrain/terrain-data.ts)