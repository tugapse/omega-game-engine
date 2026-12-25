# SpriteShapeBehaviour (`src/sprites/sprite-shape-behaviour.ts`)

This class manages the rendering, collision, and data serialization for a shape defined by a set of 2D points, allowing for filled areas, outlined edges, and optional physics collision.

## Look here to
- How do I change the default shape points or the `closed` property?
- Where is the logic to rebuild the mesh when the points change?
- How can I modify the texture filtering behavior for `fillUri` or `edgeUri`?
- What triggers the creation of `ColliderBehaviour` instances for this shape?
- How is the draw order determined based on `sortingLayer` and `orderInLayer`?

## Not here
- The base rendering framework logic: handled by `MeshRendererBehaviour` ([behaviours/renderer/mesh-renderer-behaviour.md]).
- Texture loading mechanism: handled by `Resources` ([core/resources/resources.md]).
- Mesh data structure: defined in `Mesh` ([core/mesh.md]).
- Serialization structure: defined by `JsonSerializedData` ([interfaces/json-serialized-data.md]).

## How it works
### Initialization and Setup
1. The constructor initializes the `Mesh`, sets the `SpriteShader` (using `UnlitMaterial`), and sets initial rendering properties (`renderLayer = RenderLayer.TRANSPARENT`, `enableCullFace = false`, etc.).
2. The mesh data is built immediately via `this.mesh.meshData = this.buildMesh()`.
3. The `sync()` method is called before rendering (`prepareView`, `beforeRender`, `draw`) to ensure textures and mesh data are up-to-date.

### Mesh and Texture Synchronization (`sync`)
1. `sync()` checks if `lit` property matches the shader's `lit` state and updates it if necessary.
2. It checks if `loadedFill` matches `fillUri` and calls `loadFill()` if they differ.
3. It checks if `loadedEdge` matches `edgeUri` and calls `loadEdge()` if they differ.
4. After loading, it applies texture filters (`applyFilter`) to the loaded textures.
5. It constructs a unique `key` based on version, points, shape properties, and edge length.
6. If the `key` differs from `builtKey`, `rebuildMesh(key)` is called to update the underlying mesh buffers.

### Mesh Rebuilding (`rebuildMesh`)
1. `rebuildMesh` updates `builtKey` and calls `buildMesh()` to generate new `meshData`.
2. It then deletes old buffers associated with the shader and calls `shader.initBuffers()` with the new `meshData`.

### Physics Collider Building (`update`)
1. In `update()`, if `solid` is true, no colliders exist (`!this.colliders.length`), and the `PhysicsWorld` is available, `buildColliders()` is called.
2. `buildColliders()` uses `SpriteShapeMesh.collider()` on the `outline` to get vertices/indices, creates a `ColliderBehaviour`, parents it, initializes it, and stores it in `this.colliders`.

### Serialization
1. `toJsonObject()` collects all fields defined in `SHAPE_FIELDS` and explicitly maps `points` to a serializable array format.
2. `fromJson()` restores properties from the JSON, re-initializes the `SpriteShader` if necessary, and rebuilds the mesh based on the loaded data.

## Changing it
### Changing the Shape Definition
1. Modify the `points` array or the `closed` boolean property directly on the instance.
2. Call `refresh()` on the instance to increment `this.version`.
3. The next call to `sync()` will detect the change and execute `rebuildMesh()`.

### Modifying Texture Loading Behavior
1. To change how textures are loaded, modify the logic inside `loadFill()` or `loadEdge()`.
2. If you change the error handling, ensure the `.catch()` blocks are updated to reflect the new behavior.

### Altering Mesh Generation Parameters
1. Modify the parameters passed to `SpriteShapeMesh.build()` within `buildMesh()`.
2. Note that `edgeLength` is derived from `edgeWidth` and the texture's aspect ratio, so changing `edgeWidth` requires understanding the calculation in `get edgeLength()`.

## Contracts & pitfalls
- The `points` array must be updated via `refresh()` if modified in place to trigger a mesh rebuild.
- `solid` shapes rely on `PhysicsWorld.main` being available in `update()` before `buildColliders()` can succeed.
- Texture filtering (`applyFilter`) depends on the `pixelArt` boolean; changing this requires understanding the `TextureFilterMode` constants.
- `loadedFill` and `loadedEdge` are internal state variables that must be reset to `null` during `fromJson()` to ensure subsequent texture loading is triggered correctly.

## Configuration
No configuration.
