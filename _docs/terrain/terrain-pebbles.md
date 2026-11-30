## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainPebblesBehaviour | [src/terrain/terrain-pebbles.ts](/src/terrain/terrain-pebbles.ts) |

This component is responsible for procedurally generating and rendering small, scattered rock meshes (pebbles) across a terrain surface based on specific environmental criteria. It simulates the appearance of natural ground cover by placing instanced rock meshes in areas where the terrain supports them, such as on suitable ground layers, within defined slope limits, and where the terrain's plant channel indicates stone presence.

It functions as a specialized `EntityBehaviour` that interacts heavily with the [TerrainBehaviour](/src/terrain/terrain-behaviour.md) to query terrain data like height, slope, and material layers. It manages the lifecycle of tile-based rendering, dynamically updating which tiles are visible and dropping those that move out of the camera's view or change state, thus acting as a dynamic visual layer applied on top of the base terrain geometry.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `PebbleOptions` | Interface | Defines configuration parameters for pebble generation, including density, size, slope limits, and fill behavior. |
| `STONES_CHANNEL` | Constant | A constant representing the specific plant channel index used to check for painted stone presence on the terrain. |
| `DEFAULT_PEBBLES` | Constant | A default configuration object adhering to `PebbleOptions` for easy instantiation. |
| `PebbleGround` | Interface | Holds the necessary terrain data (`TerrainGrid`) and provides a method (`cover`) to calculate layer weights at a specific point. |
| `smoothstep` | Function | A utility function implementing the smoothstep interpolation curve for gradual falloff calculations. |
| `pebbleTile` | Function | Generates the instanced mesh data (`Float32Array`) and count for a specific tile based on terrain data and options. |
| `stonyLayers` | Function | Determines which layer indices correspond to 'dirt', 'gravel', or 'rock' within a given [TerrainBehaviour](/src/terrain/terrain-behaviour.md). |
| `TerrainPebblesBehaviour` | Class | The main behaviour class that manages the rendering, updating, and configuration of the pebble layer across the terrain. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `TerrainPebblesBehaviour` operates by dividing the visible area around the camera into tiles. For each tile, it calls `pebbleTile`, which iterates over candidate points within the tile. Pebble placement is governed by a complex fitness function (`fit`) that combines terrain layer coverage, painted channel data, slope attenuation (using `smoothstep`), and optional clustering noise. The resulting instance data is then managed by `InstancedMeshRendererBehaviour` instances attached to transient `SceneEntity` objects.
- **Side Effects:** Mutates the scene graph by adding and removing `SceneEntity` instances (`this.parent!.scene!.addEntity`, `this.parent?.scene?.removeEntity`). It also mutates the internal state of the `Map<string, PebbleTile>` (`this.tiles`).
- **Error Handling:** The `pebbleTile` function includes checks to skip points if the terrain cell is invalid or if the height is below the specified water level. The `refresh` method handles missing terrain or camera data by returning early.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec3`), `Math` (standard JavaScript math functions).
- **Internal:** [./terrain-biomes](/src/terrain/terrain-biomes.md), [../entities/camera](/src/entities/camera.md), [./terrain-data](/src/terrain/terrain-data.md), [../core/color](/src/core/color.md), [../core/render/engine-quality](/src/core/render/engine-quality.md), [../behaviours/entity-behaviour](/src/behaviours/entity-behaviour.md), [./terrain-grass](/src/terrain/terrain-grass.md), [../core/render/instancing](/src/core/render/instancing.md), [../behaviours/renderer/instanced-mesh-renderer-behaviour](/src/behaviours/renderer/instanced-mesh-renderer-behaviour.md), [../interfaces/json-serialized-data](/src/interfaces/json-serialized-data.md), [../materials/lit-material](/src/materials/lit-material.md), [../shaders/lit-shader](/src/shaders/lit-shader.md), [../core/mesh](/src/core/mesh.md), [./terrain-noise](/src/terrain/terrain-noise.md), [../entities/entity](/src/entities/entity.md), [./terrain-behaviour](/src/terrain/terrain-behaviour.md), [./terrain-rock-mesh](/src/terrain/terrain-rock-mesh.md).