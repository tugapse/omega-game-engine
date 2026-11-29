## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainCave | [src/terrain/terrain-cave.ts](/src/terrain/terrain-cave.ts) |

This component defines the geometric and structural data necessary to represent a cave system carved through a terrain. It models a cave as a graph composed of nodes (points with radii) and edges (tunnels connecting nodes). The core responsibility is to calculate the geometric properties of the air carved by the cave, including its boundary, its mesh representation, and its influence on the surrounding terrain.

This file serves as a critical data model and geometric calculation service within the terrain generation pipeline. It interfaces with the [TerrainGrid](/src/terrain/terrain-data.md) to determine the rock surface, and provides functions like [caveMesh](/src/terrain/terrain-cave.ts) and [caveHoles](/src/terrain/terrain-cave.ts) which are used by rendering or chunk processing systems to determine what is visible or carved out.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CaveNode` | Interface | Defines a point within a cave, including its 3D coordinates and radius. |
| `CaveNodeKind` | Type | Enumerates the semantic type of a cave node ('entrance', 'tunnel', 'chamber'). |
| `TerrainCave` | Interface | Represents a complete cave, containing its nodes, edges, and optional roughness/seed parameters. |
| `CaveBox` | Type | A tuple defining an axis-aligned bounding box in 6 dimensions (min/max x, y, z). |
| `CAVE_BLEND` | Constant | Defines the blending factor used when calculating distances between shapes. |
| `CAVE_FLOOR` | Constant | Defines the proportion of the radius used to flatten the tunnel floor. |
| `CAVE_SQUASH` | Constant | Defines the ratio of tunnel width to height for shaping the tunnel cross-section. |
| `ROUGH_FADE` | Constant | A tuple defining the start and end depths for wall roughness effects. |
| `CAVE_SURFACE_SINK` | Constant | Defines how far the cave mesh sinks into the ground surface. |
| `pitCave` | Function | Creates a basic `TerrainCave` representing a vertical shaft or pit. |
| `caveBounds` | Function | Calculates the minimum bounding box (`CaveBox`) that encompasses a given `TerrainCave`. |
| `boxesMeetXZ` | Function | Checks if two bounding boxes overlap in the X and Z dimensions, ignoring height. |
| `caveDistance` | Function | Calculates the signed distance from a point $(x, y, z)$ to the cave's air volume, incorporating roughness and mouth effects. |
| `mouthRoughness` | Function | Calculates the maximum displacement caused by the cave's mouth bumps based on its roughness. |
| `roughness` | Function | Calculates the maximum displacement caused by the cave's rough walls based on its roughness. |
| `CaveMesh` | Interface | Defines the structure for the final mesh output, containing vertex data (positions, normals, uvs) and indices. |
| `caveMesh` | Function | Generates the mesh representing the rock surface surrounding the cave, clipped by the terrain. |
| `caveHoles` | Function | Determines which grid cells within a chunk are cut by the cave, returning a mask of holes. |
| `caveShapes` | Function | Gathers the necessary geometric parameters (capsule endpoints, roughness, seed) for the ground shader to cut cave air. |
| `groundChecksum` | Function | Generates a checksum based on the terrain height values within a bounding box, used to detect terrain changes. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component relies heavily on Signed Distance Functions (SDFs). `caveDistance` computes the minimum distance to the union of spheres (nodes) and capsules (edges), blending these distances using `smoothMin`. It then applies modifiers for roughness (using 3D noise) and mouth bumps. `caveMesh` uses marching cubes-like principles on a grid defined by the cave's bounds, sampling the rock surface where the distance function transitions from negative (inside air) to positive (outside rock). `caveHoles` checks the distance function at grid points to determine if the ground is being carved.
- **Side Effects:** None. All functions operate on input data structures (`TerrainGrid`, `TerrainCave`) and return new data structures (e.g., `CaveMesh`, `Uint8Array`).
- **Error Handling:** Fallbacks are implemented for missing data (e.g., `grid.heightAt` returning `null` uses `-Infinity` or `0`), and division by zero is guarded against in distance calculations (e.g., `len2 > 0` check in `capsule`).

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` object (standard JavaScript math functions).
- **Internal:** [TerrainGrid](/src/terrain/terrain-data.md)