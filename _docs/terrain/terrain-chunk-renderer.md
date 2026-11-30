## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TerrainChunkRenderer | [src/terrain/terrain-chunk-renderer.ts](/src/terrain/terrain-chunk-renderer.ts) |

This component is responsible for rendering a single segment of terrain, known as a chunk. Its primary duty is to manage the geometry (vertices, normals, UVs) and indexing for the chunk, dynamically generating or updating these buffers based on the terrain's height data and structural changes like holes. It integrates Level of Detail (LOD) selection, ensuring that rendering complexity matches the camera's distance to maintain performance.

As a subclass of [MeshRendererBehaviour](/src/terrain/behaviours/renderer/mesh-renderer-behaviour.md), it acts as a specialized rendering entity within the terrain system. It consumes data from [TerrainChunkData](/src/terrain/terrain-data.md) and uses the [TerrainShader](/src/terrain/terrain-shader.md) to draw the geometry, fitting into the rendering pipeline managed by the engine.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `lodDistances` | Property | An array defining the maximum distances (in meters) for which LOD levels 0, 1, and 2 are rendered, respectively. |
| `skirtDepth` | Property | Defines how far the skirt geometry hangs below the chunk border in meters. |
| `lod` | Property | Stores the current Level of Detail index selected for rendering this frame. |
| `distanceTo(point: vec3 | undefined): number` | Method | Calculates the distance from a given world point to the nearest point on the chunk's bounding box. |
| `worldBounds(out: Sphere): boolean` | Method | Calculates the world-space bounding sphere for the chunk, populating the provided `Sphere` object. |
| `destroy()` | Method | Cleans up all associated WebGL buffers and shader resources. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `refresh` method orchestrates the geometry updates. It checks if the chunk's height data (`chunk.heightVersion`) or hole structure (`chunk.holeVersion`) has changed. If necessary, it calls `writeIndices` to rebuild the index buffers for all LODs, and then calls `fillChunkVertices` to regenerate the vertex, normal, and UV data. The `beforeRender` hook handles LOD selection based on the distance to the main camera, updating the active index buffer accordingly.
- **Side Effects:** The component heavily interacts with the WebGL context (`this._gl`) to create, bind, and upload buffers (`gl.createBuffer`, `gl.bufferData`). It mutates the internal state (`this.version`, `this.lod`, `this.builtVersion`, etc.) and modifies the shader's buffer references.
- **Error Handling:** The `refresh` method includes checks (`if (!this.shader) return;`) to prevent execution if the shader has not been initialized. The `destroy` method handles buffer deletion safely by checking for null buffer references.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:**
    - [MeshRendererBehaviour](/src/terrain/behaviours/renderer/mesh-renderer-behaviour.md)
    - [MeshData](/src/core/mesh.md)
    - [Sphere](/src/core/render/culling.md)
    - [EngineQuality](/src/core/render/engine-quality.md)
    - [Camera](/src/entities/camera.md)
    - [TerrainChunkData](/src/terrain/terrain-data.md)
    - [TerrainGrid](/src/terrain/terrain-data.md)
    - [TerrainShader](/src/terrain/terrain-shader.md)
    - [chooseLod](/src/terrain/terrain-mesh.md)
    - [chunkIndices](/src/terrain/terrain-mesh.md)
    - [chunkVertexCount](/src/terrain/terrain-mesh.md)
    - [fillChunkVertices](/src/terrain/terrain-mesh.md)
    - [TERRAIN_LODS](/src/terrain/terrain-mesh.md)