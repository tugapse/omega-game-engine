## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainData | /terrain/terrain-data.ts |

This component defines the core data structures and logic for representing terrain chunks in a voxel-like grid system. It manages height data, surface texture layers (splat maps), and structural features like holes and hand-painted plant overlays for individual terrain chunks. The system is designed to handle terrain data in a grid format, where chunks are organized spatially, allowing for efficient querying of height, surface properties, and structural integrity across the entire terrain.

This module serves as the primary data model for terrain geometry and material properties. It encapsulates the `TerrainChunkData` for localized storage and the `TerrainGrid` for managing the sparse collection of these chunks across the entire world. It interfaces with external geometry libraries like `gl-matrix` for vector operations, fitting into the core data management layer of the engine, distinct from rendering or physics execution.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `TerrainSettings` | Interface | Defines shared parameters for all terrain chunks, including resolution, size, and height range. |
| `DEFAULT_TERRAIN_SETTINGS` | Constant | A predefined set of standard parameters for terrain chunk initialization. |
| `MAX_TERRAIN_LAYERS` | Constant | The maximum number of material layers supported by the terrain system. |
| `PLANT_CHANNELS` | Constant | The number of channels used in the plant mask for terrain layers. |
| `OLD_PLANT_CHANNELS` | Constant | The number of channels used in older plant mask formats. |
| `PLANTS_NEUTRAL` | Constant | The neutral value used in plant masks to indicate no specific layer influence. |
| `PlantChannel` | Type | Enumerates the types of plant layers: 'trees', 'grass', 'stones', 'rocks'. |
| `PLANT_CHANNEL_NAMES` | Constant | An array mapping `PlantChannel` types to their string names. |
| `plantChannelIndex` | Function | Calculates the zero-based index for a given `PlantChannel`. |
| `paintedFit` | Function | Calculates the resulting plant growth fit based on automated layer fit and manual paint input. |
| `TerrainChunkData` | Class | Represents the data for a single, localized terrain chunk, managing heights, splat maps, holes, and plants. |
| `cellHeight` | Function | Calculates the interpolated height within a single cell based on the heights of its four corner vertices. |
| `encodeHeights` | Function | Converts an array of floating-point heights into a 16-bit unsigned integer array within a specified range. |
| `decodeHeights` | Function | Converts a 16-bit unsigned integer array back into an array of floating-point heights within a specified range. |
| `TerrainGrid` | Class | Manages the sparse collection of `TerrainChunkData` instances across the entire terrain space, providing global access methods. |

## 3. Implementation Details & Side Effects
- **Core Logic:** `TerrainChunkData` manages local data integrity, using version counters (`heightVersion`, `splatVersion`, etc.) to track changes. Height interpolation is handled by `cellHeight` using bilinear-like logic across the two triangles forming a cell. `TerrainGrid` uses a `Map` keyed by chunk coordinates (`cx, cz`) to implement sparse storage. Global access methods like `heightAt` and `normalAt` translate world coordinates into chunk coordinates and then query the appropriate chunk data.
- **Side Effects:** None. The component is purely a data structure manager; it does not interact with the network, filesystem, or external mutable global state outside of its internal data structures.
- **Error Handling:** `TerrainGrid` constructor throws an `Error` if the resolution is not a power of two. `TerrainChunkData.setHoles` throws an `Error` if the provided mask size does not match the expected cell count.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (imported as `vec3`).
- **Internal:** [terrain-biomes](/terrain/terrain-biomes.md)