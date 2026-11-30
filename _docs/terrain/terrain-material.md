## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainMaterial | [src/terrain/terrain-material.ts](/src/terrain/terrain-material.ts) |

This component defines the `TerrainMaterial`, which encapsulates all visual and procedural rules governing how terrain surfaces are rendered. Its primary responsibility is to manage the blending of multiple terrain layers—each defined by textures and specific blending rules—into a cohesive surface appearance. It handles the complex process of generating and caching the necessary WebGL resources, such as texture arrays, based on the configured layers.

This material acts as a core rendering configuration object within the application's material system. It inherits from [LitMaterial](/src/materials/lit-material.md) and utilizes data structures from [TerrainLayer](/src/terrain/terrain-rules.md) to drive shader uniforms via the `uniforms()` method. It integrates texture loading via helper functions that interact with the browser's DOM environment.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `cachedGroundTexture` | Function | Retrieves or generates a `GroundTexture` for a specific terrain layer kind and size, ensuring that the texture is only created once per unique combination. |
| `TerrainMaterial` | Class | Extends `LitMaterial` to manage terrain rendering properties, including layer definitions, blending parameters, and texture resource management. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `TerrainMaterial` manages two primary states: the shader uniforms (`packed`) and the GPU texture resources (`arrays`). The `uniforms()` method lazily computes and caches the packed rules using `packLayerUniforms` whenever the material's `version` changes. The `textures()` method handles the creation or retrieval of `TextureArray` objects for a given `WebGL2RenderingContext`, ensuring that textures are regenerated only when the `textureVersion` is outdated. The `fromJson` method allows deserialization of material properties.
- **Side Effects:** The code interacts with the browser's DOM environment via the `loadInto` function, which creates `Image` and `canvas` elements to load external texture URIs into the `TextureArray`. It also manages internal state mutation for caching and version tracking.
- **Error Handling:** The `loadInto` function includes a `try...catch` block to warn the console if an image fails to load from a URI, preventing a hard crash during texture loading.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Image`, `canvas` (Browser APIs)
- **Internal:** [JsonSerializedData](/src/interfaces/json-serialized-data.md), [LitMaterial](/src/materials/lit-material.md), [TextureArray](/src/textures/texture-array.md), [TerrainLayer](/src/terrain/terrain-rules.md), [GroundTexture](/src/terrain/terrain-textures.md)