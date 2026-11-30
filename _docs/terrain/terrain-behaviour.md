## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainBehaviour | [src/terrain/terrain-behaviour.ts](/src/terrain/terrain-behaviour.ts) |

This component manages the entire state and behavior of a terrain system within the application. Its primary responsibility is to maintain the grid of terrain chunks, handle terrain modification operations (sculpting, painting, cutting holes), and manage complex features like caves and biomes. It acts as the central controller for all terrain data manipulation, ensuring consistency between the underlying data structures and the visual representation.

Architecturally, `TerrainBehaviour` functions as a high-level service layer, inheriting from [EntityBehaviour](/src/behaviours/entity-behaviour.ts). It orchestrates interactions between various specialized sub-systems, including [TerrainGrid](/src/terrain/terrain-data.ts), [TerrainMaterial](/src/terrain/terrain-material.ts), [PhysicsWorld](/src/physics/physics-world.ts), and rendering components like [TerrainChunkRenderer](/src/terrain/terrain-chunk-renderer.ts). It is responsible for serialization/deserialization of the entire terrain state.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SavedTerrainChunk` | Interface | Defines the structure for saving a single terrain chunk, including height data, splats, holes, plants, and biome ID. |
| `TerrainBehaviour` | Class | Manages terrain state, handles updates, editing operations, and serialization. |
| `TerrainBehaviour.settings` | Getter | Returns the current `TerrainSettings` object used by the terrain grid. |
| `TerrainBehaviour.hasBiomes` | Getter | Checks if the terrain configuration includes biome data. |
| `TerrainBehaviour.setChunkBiome` | Method | Sets a specific biome ID for a chunk at given grid coordinates. |
| `TerrainBehaviour.biomeWeightsAt` | Method | Calculates the biome weights at a specific world point using the terrain's biome maps. |
| `TerrainBehaviour.plantDensityAt` | Method | Calculates the density of plant growth at a world point based on biome weights for a given channel. |
| `TerrainBehaviour.addCave` | Method | Adds a new `TerrainCave` to the terrain's list, registering it for updates. |
| `TerrainBehaviour.addPit` | Method | Creates a new `TerrainCave` representing a pit at a world point and adds it to the terrain. |
| `TerrainBehaviour.addTunnel` | Method | Creates a new `TerrainCave` representing a tunnel between two world points and adds it to the terrain. |
| `TerrainBehaviour.extendCave` | Method | Extends an existing `TerrainCave` by adding a new node and tunnel segment. |
| `TerrainBehaviour.caveEndAt` | Method | Finds the nearest suitable point on an existing cave structure to extend a tunnel from. |
| `TerrainBehaviour.applyCave` | Method | Replaces a set of existing caves with a new cave structure, managing undo state. |
| `TerrainBehaviour.removeCave` | Method | Removes a specified `TerrainCave` from the terrain. |
| `TerrainBehaviour.caveAt` | Method | Finds the nearest cave structure intersecting a given world point. |
| `TerrainBehaviour.beginStroke` | Method | Initiates a new undoable stroke, setting the context for subsequent edits. |
| `TerrainBehaviour.endStroke` | Method | Finalizes the current stroke, committing changes to the history. |
| `TerrainBehaviour.sculptAt` | Method | Performs one step of sculpting at a world point using a specified tool and brush. |
| `TerrainBehaviour.holesAt` | Method | Cuts holes around a world point within a given radius, managing stroke context. |
| `TerrainBehaviour.clearHoles` | Method | Fills all existing holes in the terrain grid as a single undo step. |
| `TerrainBehaviour.paintAt` | Method | Performs one step of painting a specific terrain layer at a world point. |
| `TerrainBehaviour.paintPlantsAt` | Method | Performs one step of painting plants (trees/grass) at a world point based on the paint mode. |
| `TerrainBehaviour.clearPlants` | Method | Clears painted plants from the grid, optionally targeting a specific channel. |
| `TerrainBehaviour.terraceAt` | Method | Performs one step of terracing at a world point, creating stepped terrain. |
| `TerrainBehaviour.erodeAt` | Method | Performs one step of erosion at a world point, simulating natural erosion processes. |
| `TerrainBehaviour.stampAt` | Method | Applies a specific shape stamp (dig or fill) at a world point as an undo step. |
| `TerrainBehaviour.rampAt` | Method | Creates a ramp (slope) between two world points, applying height changes across the path. |
| `TerrainBehaviour.undo` | Method | Reverts the terrain grid state by one step in the history. |
| `TerrainBehaviour.redo` | Method | Reapplies the last undone terrain grid state. |
| `TerrainBehaviour.layerWeightsAt` | Method | Calculates the combined weight of all terrain layers at a specific terrain-space point, including painting effects. |
| `TerrainBehaviour.bakeRules` | Method | Applies the procedural rules (noise, etc.) to the terrain, writing the results into the splat map for manual painting. |
| `TerrainBehaviour.clearPainting` | Method | Resets the splat map, reverting changes made by manual painting back to the procedural rules. |
| `TerrainBehaviour.showBrush` | Method | Updates the terrain material to display a brush indicator at a world point. |
| `TerrainBehaviour.sync` | Method | Synchronizes the terrain's entity representation in the scene with the current state of the `TerrainGrid`. |
| `TerrainBehaviour.applyTerrainQuality` | Method | Applies rendering quality presets (like LOD bias and triplanar mapping) to the terrain. |
| `TerrainBehaviour.applyLod` | Method | Updates the Level of Detail distances for all rendered chunks based on current settings. |
| `TerrainBehaviour.saveChunks` | Method | Serializes the current state of all terrain chunks into a list of `SavedTerrainChunk`. |
| `TerrainBehaviour.loadChunks` | Method | Reconstructs the terrain grid from a list of `SavedTerrainChunk` data. |
| `TerrainBehaviour.toJsonObject` | Method | Serializes the entire `TerrainBehaviour` instance into a `JsonSerializedData` object for saving. |
| `TerrainBehaviour.fromJson` | Method | Loads the `TerrainBehaviour` instance from a `JsonSerializedData` object. |
| `cloneCaves` | Function | Deep clones an array of `TerrainCave` objects, preserving structural integrity for history management. |
| `sameMask` | Function | Compares two hole masks (`Uint8Array` or `null`) for equality. |
| `packHoleBits` | Function | Serializes a `Uint8Array` of hole cells into a compact bitmask format (`Uint8Array`). |
| `unpackHoleBits` | Function | Deserializes a compact bitmask (`Uint8Array`) back into a cell-based hole mask (`Uint8Array`). |
| `toBase64` | Function | Encodes a `Uint8Array` into a Base64 string representation. |
| `fromBase64` | Function | Decodes a Base64 string back into a `Uint8Array`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component manages terrain state through a combination of an immutable grid structure (`TerrainGrid`) and mutable history tracking (`TerrainHistory`). Updates are driven by calls to `sync()`, which ensures that the scene entities match the grid state. Terrain modification methods (`sculptAt`, `paintAt`, etc.) utilize the `TerrainHistory` to record changes, allowing for undo/redo functionality. Biome calculation involves complex spatial sampling using `reliefField` and `biomeWeightsAt` to determine how different biomes influence terrain properties at any point. Cave generation involves complex geometric operations using `caveBounds` and mesh generation (`caveMesh`) to create collision and rendering entities.
- **Side Effects:** The code heavily interacts with the external scene graph via `this.parent?.scene` to create, remove, and update `SceneEntity` instances (for chunks and caves). It mutates the state of `TerrainGrid` and `TerrainMaterial`. It also interacts with the physics system by creating and updating `ColliderBehaviour` instances in the [PhysicsWorld](/src/physics/physics-world.ts).
- **Error Handling:** The `growChunk` method explicitly throws an error if an attempt is made to grow a chunk onto an already existing cell. The `raycast` method handles missing ground by returning `undefined`. The history system provides robust rollback mechanisms for most editing operations.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [EntityBehaviour](/src/behaviours/entity-behaviour.ts), [SceneEntity](/src/entities/entity.ts), [JsonSerializedData](/src/interfaces/json-serialized-data.ts), [ColliderBehaviour](/src/physics/collider-behaviour.ts), [PhysicsWorld](/src/physics/physics-world.ts), [Shader](/src/shaders/shader.ts), [TerrainGrid](/src/terrain/terrain-data.ts), [TerrainMaterial](/src/terrain/terrain-material.ts), [TerrainChunkRenderer](/src/terrain/terrain-chunk-renderer.ts), [TerrainQuality](/src/core/render/engine-quality.ts)