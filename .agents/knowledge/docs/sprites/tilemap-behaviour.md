# TilemapBehaviour (`src/sprites/tilemap-behaviour.ts`)

This file implements the `TilemapBehaviour`, which renders a grid of tiles from a tileset image as a single mesh, optionally enabling collision detection for solid tiles.

## Look here to
- How to change the tile size or the number of columns/rows in the tilemap?
- Where to modify the logic for generating collision boxes for solid tiles?
- How to force a mesh rebuild when the tile grid is modified outside of `setTile`?
- What controls the rendering order based on `sortingLayer` and `orderInLayer`?
- How to ensure the tilemap texture is correctly loaded and filtered for pixel art?

## Not here
- The definition of the tile set image asset URL: controlled by `tilesetUri`.
- The underlying mesh data structure: defined in [core/mesh.md](/core/mesh.md).
- The logic for loading textures from assets: handled by [core/resources/resources.md](/core/resources/resources.md).
- The physics collision box creation: handled by [physics/collider-behaviour.ts](/physics/collider-behaviour.ts).

## How it works
### Initialization and Setup
1. The `TilemapBehaviour` is instantiated, setting `renderLayer` to `RenderLayer.TRANSPARENT` and initializing the `Mesh` and `SpriteShader` using `gl`.
2. The initial mesh data is created by calling `this.grid.mesh(this.tileSize, this.columns, this.rows)` on the internal `TileGrid`.
3. The `sync()` method is called during `prepareView`, `beforeRender`, and `draw` to ensure the mesh and texture are up to date.

### Mesh Synchronization (`sync`)
1. `sync()` checks if `this.loadedUri` matches `this.tilesetUri`; if not, `loadTexture()` is called.
2. If the texture is loaded (`tex?.isImageLoaded`), `applyFilter(tex)` is called to set texture filtering based on `this.pixelArt`.
3. A unique key is generated based on `this.version`, `this.tileSize`, `this.columns`, `this.rows`, and grid dimensions.
4. If the key differs from `this.builtKey`, `rebuildMesh(key)` is called to update the mesh data and shader buffers.

### Mesh Rebuilding (`rebuildMesh`)
1. `rebuildMesh` updates `this.builtKey`.
2. It generates new mesh data using `this.grid.mesh(...)`.
3. It deletes old buffers associated with the shader and calls `this.shader.initBuffers(...)` with the new mesh data.

### Collision Building (`update` and `buildColliders`)
1. In `update`, if `this.solid` is true, no colliders exist (`!this.colliders.length`), and the grid contains tiles (`this.grid.tiles.some((t) => t >= 0)`), `buildColliders()` is called.
2. `buildColliders()` iterates over `this.grid.solidRects()`, creating a `ColliderBehaviour` for each solid area and adding it to `this.colliders`.
3. `destroy()` calls `dropColliders()` to clean up all created colliders.

## Changing it
### Modifying Tilemap Dimensions or Tile Size
1. Change `this.columns`, `this.rows`, or `this.tileSize` in the component instance.
2. Call `this.refresh()` to increment `this.version` and trigger a mesh rebuild via `sync()`.

### Changing Tile Content
1. Use `setTile(x, y, tile)` to place a tile, which increments `this.version` if a change occurs.
2. If the grid is modified directly (e.g., by accessing `this.grid` directly), call `this.refresh()` to ensure `sync()` rebuilds the mesh.

### Enabling/Disabling 2D Shadows
1. Set `this.castShadows2D = true` or `false`.
2. Ensure the rendering pipeline supports the `Shadows2DPass` logic that reads this flag.

## Contracts & pitfalls
- The `grid` object must be initialized correctly upon deserialization via `fromJson`, using `TileGrid(Number(g.width) || 16, Number(g.height) || 16, Array.isArray(g.tiles) ? g.tiles.map(Number) : undefined)`.
- `this.colliders` are transient; they are created in `update` and destroyed in `destroy()` and are never saved via `toJsonObject()`.
- Mesh rebuilding relies on the `SpriteShader` having an initialized shader program (`this._shaderProgram`) before `rebuildMesh` is called.
- Texture filtering (`magFilter`, `minFilter`) is determined by `this.pixelArt` being true (NEAREST) or false (LINEAR/LINEAR_MIPMAP_LINEAR).

## Configuration
No configuration.
