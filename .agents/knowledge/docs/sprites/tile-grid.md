# TileGrid (`src/sprites/tile-grid.ts`)

This file defines the `TileGrid` class, which represents the logical structure of a tilemap using integer IDs for tiles, separate from any rendering or geometry.

## Look here to
- How to check if a specific coordinate (x, y) falls within the grid boundaries?
- How to retrieve the tile ID at a given (x, y) coordinate?
- How to generate the geometric mesh data for the entire grid based on a sprite sheet?
- How to calculate the bounding boxes for collision detection from the tile IDs?
- How to change the dimensions of the grid while preserving existing tile data?

## Not here
- The definition of a tile rectangle structure: `TileRect` is defined here, but its usage context is in collision calculation.
- The actual sprite sheet UV mapping logic: Handled by `SpriteSheet.frameUv` (in `src/sprites/sprite-sheet.ts`).
- The structure of the resulting geometry: Defined in `MeshData` (`core/mesh.ts`).

## How it works
### Grid Initialization and Access
1. The `TileGrid` is instantiated with `width`, `height`, and an optional `tiles` array.
2. If `tiles` is provided, it is validated against `width * height`; if mismatched, `TileGrid.fit` is called to adjust the data to the specified dimensions.
3. Accessing a tile via `get(x, y)` first checks `inside(x, y)` to ensure coordinates are valid; if not, it returns -1.
4. Setting a tile via `set(x, y, tile)` checks boundaries; if valid, it updates the internal array, ensuring the new value is not identical to the existing one before modification.

### Mesh Generation (`mesh`)
1. The function iterates through every cell (x, y) in the grid.
2. For each cell, it calls `SpriteSheet.frameUv` using the tile ID to get UV coordinates and scaling information.
3. If the tile ID is less than 0, the cell is skipped.
4. Vertices, normals, and UVs are constructed for the quad representing the tile, and indices are generated to form two triangles per tile.
5. A `MeshData` object is returned containing all accumulated geometry data.

### Solid Rectangle Calculation (`solidRects`)
1. The function iterates row by row (y from 0 to `height - 1`).
2. Within each row, it identifies contiguous runs of non-negative tile IDs (`runs`).
3. It uses a `Map` (`open`) to track vertical runs: for each run, it checks if a run with the same width exists in the previous row's `open` set.
4. If a match exists, the height of that existing run is incremented; otherwise, the run is added to the tracking map.
5. After processing a row, the current `open` set is merged into the `next` set, and the finalized rectangles from the previous row are added to the `done` list.
6. Finally, all remaining entries in `open` are added to `done`, and the complete list is sorted by Y then X.

## Changing it
### Adjusting Tilemap Dimensions
1. Modify the `resize(width, height)` method to alter the logic for how existing tiles are mapped to the new dimensions.
2. Ensure that the `TileGrid.fit` static method correctly handles the boundary conditions when resizing down.
3. If the resizing logic needs to preserve specific tile data outside the bottom-left corner, modify the loop bounds within `TileGrid.fit`.

### Customizing Mesh Generation Output
1. Modify the `mesh` method to change how vertices, normals, or UVs are calculated for a tile.
2. If different geometry should be generated for different tile IDs, introduce a conditional check inside the loop based on `tile`.
3. If the rendering system requires different vertex ordering (e.g., clockwise vs counter-clockwise), adjust the order of vertices pushed to the `vertices` array.

## Contracts & pitfalls
- The `tiles` array must always be exactly `width * height` long upon construction, or `TileGrid.fit` will be called.
- `get(x, y)` returns -1 if coordinates are outside the bounds $[0, width-1] \times [0, height-1]$.
- `set(x, y, tile)` returns `false` if the coordinates are outside the grid, or if the tile ID being set is identical to the existing tile ID.
- `solidRects()` returns rectangles sorted first by Y, then by X.
- The `mesh()` method relies on `SpriteSheet.frameUv` to correctly map tile IDs to UV coordinates; incorrect sprite sheet configuration will yield incorrect geometry.

## Configuration
No configuration.
