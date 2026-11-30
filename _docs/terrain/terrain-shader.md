## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainShader | [src/terrain/terrain-shader.ts](/src/terrain/terrain-shader.ts) |

This component implements the rendering logic for a single terrain chunk using a custom shader program. Its primary responsibility is to manage the complex rendering pipeline for terrain surfaces, incorporating features like material textures, splat maps, biome data, and optional cave geometry. It extends `LitShader` to handle the specific setup required for terrain rendering, including dynamic shader recompilation based on feature flags.

The `TerrainShader` acts as a specialized rendering unit within the engine's rendering system. It consumes data from `TerrainMaterial` and `TerrainChunkData` to configure its WebGL state, binding texture arrays and setting uniforms. It integrates with global quality settings via [EngineQuality](/src/core/render/engine-quality.ts) and manages its shader variants based on parameters like `triplanar` or the presence of caves.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `TERRAIN_UNITS` | Object | Defines the texture unit indices for terrain layers: albedo, normal, splat0, splat1, and biome. |
| `CaveShapeUniforms` | Interface | Defines the structure for uniform data related to cave shapes, including arrays for shape data, noise, and count. |
| `TerrainShader` | Class | Manages the rendering state and shader program for a terrain chunk. It handles initialization, data loading, and destruction. |
| `TerrainShader.detailDistance` | Static Property | Provides read/write access to the terrain detail distance, affecting rendering LOD. |
| `TerrainShader.baseY` | Property | World height offset for the terrain's origin. |
| `TerrainShader.caveDarkDepth` | Property | Defines the depth below ground where cave darkness begins. |
| `TerrainShader.caveDarkness` | Property | Defines the darkness level within a cave. |
| `TerrainShader.caveShapes` | Getter/Setter | Retrieves or sets the cave shape uniform data for the chunk. Triggers recompilation if the count changes. |
| `TerrainShader.terrainMatrix` | Property | Holds the terrain's model matrix, used when rendering cave shapes. |
| `caveLayers` | Function | Calculates the appropriate rock layer (wall) and dirt/gravel layer (floor) indices from a `TerrainMaterial` for cave rendering. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `initialize` method is responsible for determining the correct shader variant based on configuration flags (`INSTANCED`, `TRIPLANAR`, `CAVE`, `CAVE_CUT`) and asynchronously compiling or retrieving the shared `WebGLProgram`. The `loadDataIntoShader` method systematically uploads material properties, texture bindings (albedo, normal, splats, biome), and chunk-specific data (cave shapes, biome maps) to the active shader program. Texture updates (`updateBiome`, `updateSplat`) are performed only when the underlying chunk data versions change.
- **Side Effects:** The code heavily interacts with the WebGL context (`this.gl`), performing texture creation, binding, uniform setting, and program usage (`gl.useProgram`). It mutates the global `programs` Map, which stores compiled shader programs keyed by the context and define string.
- **Error Handling:** The `initialize` method uses Promises to handle asynchronous compilation. If a program is not available, it returns `false` upon failure. The `recompile` method sets `_initialized` to false and calls `initialize` to trigger a state refresh.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:**
    - [../core/render/engine-quality](/src/core/render/engine-quality.ts)
    - [../entities/camera](/src/entities/camera.ts)
    - [../enums/shader-uniforms.enum](/src/enums/shader-uniforms.enum.ts)
    - [../shaders/lit-shader](/src/shaders/lit-shader.ts)
    - [../shaders/shader](/src/shaders/shader.ts)
    - [../shaders/shader-sources](/src/shaders/shader-sources.ts)
    - [./terrain-data](/src/terrain/terrain-data.ts)
    - [./terrain-material](/src/terrain/terrain-material.ts)