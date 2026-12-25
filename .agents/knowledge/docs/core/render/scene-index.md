# SceneIndex (`src/core/render/scene-index.ts`)

This file manages the spatial indexing of scene entities, allowing for efficient culling and querying based on entity location within the scene.

## Look here to
- change the spatial indexing method used for scene entities (e.g., switch from Octree to Quadtree)
- adjust how frequently the spatial tree is updated relative to rendering frames
- determine if an entity should be included in the spatial index or treated as always visible
- find out why an entity is not being found during a view query
- understand the criteria for an entity to be considered "loose" in the spatial index

## Not here
- The definition of an entity's properties: found in [entities/entity.md](/entities/entity.md).
- The specific rendering behavior logic: found in [behaviours/renderer/renderer-behaviour.md](/behaviours/renderer/renderer-behaviour.md).
- The enumeration of render layers: found in [enums/render-layer.enum.md](/enums/render-layer.enum.md).
- The implementation details of the spatial tree structure: found in [../spatial/loose-tree.md](/../spatial/loose-tree.md).

## How it works
### Initializing and Syncing the Index
1. The `SceneIndex` is initialized, defaulting to `SpatialIndexMode.None`.
2. When `sync(objects)` is called, if `enabled` is false, the index is cleared.
3. If enabled, the code checks if the current `mode` matches the required tree type (Octree/Quadtree); if not, `clear()` is called and a new `LooseTree` is instantiated.
4. `match(objects)` is called to reconcile the current list of entities against the provided `objects`, updating `this.entries` and `this.byEntity`.
5. `check(e)` is called for every entry in `this.entries` to update entity state and determine spatial placement.
6. If the frame count is not a multiple of `updateInterval`, the loop exits early, deferring placement of waiting entities.
7. Otherwise, entities in `this.waiting` are placed into the tree via `this.tree!.place(e)`, and `this.waiting` is cleared.

### Querying for Visible Entities
1. `query(views)` starts by collecting all entities in `this.always`.
2. It then calls `this.tree?.query(views, ...)` to add entities found within the view frustums to the collection.
3. The resulting list is sorted by entity `order` and mapped back to `SceneEntity` objects for return.
4. `queryLights(views)` converts light matrices into frustum planes using `Culling.frustumPlanes` and calls `query` with the resulting planes.

## Changing it
### Changing the Spatial Indexing Mode
1. Modify the `mode` property on `SceneIndex` to a different `SpatialIndexMode` value.
2. Ensure that if the mode changes, the `sync` method correctly calls `this.clear()` to rebuild the index structure.
3. Update any dependent systems that rely on the index being present or absent.

### Modifying Update Frequency
1. Change the `updateInterval` property on `SceneIndex`.
2. Adjust the logic within `sync` to reflect the new frame threshold for placing entities from `this.waiting`.

## Contracts & pitfalls
- The `sync` method must be called once per view with up-to-date matrices before `query` is called.
- `match(objects)` assumes that if the length of `this.entries` matches `objects.length`, the entities are in the same order; otherwise, a full re-indexing occurs.
- Entities that fail bounding checks or are not fully loaded are placed into `this.always` and are not placed in the tree.
- The `query` method returns entities sorted strictly by their `order` property.
- The `check` method relies on `RendererBehaviour` providing valid bounds via `renderer.worldBounds(bounds)` for placement in the tree.

## Configuration
No configuration.
