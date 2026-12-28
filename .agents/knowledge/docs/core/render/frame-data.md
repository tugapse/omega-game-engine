# FrameData (`src/core/render/frame-data.ts`)

This file defines the `FrameData` structure, which encapsulates all necessary rendering information—camera, visible entities, lights, and time—that is computed once per frame and shared across rendering passes.

## Look here to
- How to structure the data passed to rendering passes for a single frame.
- Where to find the sorted lists of opaque and transparent entities for rendering.
- How to compute the view-projection matrix and frustum planes for culling.
- How to modify the entity selection logic during frame data building, especially regarding `forProbe`.

## Not here
- The definition of `Camera` or `Scene` objects themselves ([entities/entities.md]).
- The logic for individual light properties ([entities/lights/light.md]).
- The implementation of spatial querying ([index.md]).

## How it works
### Building FrameData
1. The `FrameDataBuilder.build` method starts by calculating the `viewProjection` matrix using `camera.projectionMatrix` and `camera.viewMatrix`.
2. Frustum planes are derived from the `viewProjection` matrix using `Culling.frustumPlanes`.
3. The code iterates over entities, either querying the `scene.spatialIndex` (if enabled) or iterating over `scene.objects`.
4. Entities are filtered based on activity, visibility, and rendering capabilities (`renderer.castShadows`, `renderer.shadowOnly`).
5. Entities are categorized into `skybox`, `opaque`, or `transparent` based on `renderer.renderLayer`.
6. If the entity is transparent and has a `levelHeight`, it is added to a map (`levels`) for later level splitting.
7. After initial population, opaque entities are sorted by `late` then `distance`.
8. If `levels.size` is greater than zero, `FrameDataBuilder.splitByLevels` is called to adjust `late` values for transparent drawables.
9. Transparent entities are sorted by `late`, then `order`, then descending `distance`.
10. Finally, a `FrameData` object is constructed containing the processed lists, camera, lights, and time.

### Splitting by Levels
1. `FrameDataBuilder.splitByLevels` retrieves all known `heights` from the `levels` map.
2. For each drawable, if it is in the `levels` map, its `late` is set to 1.
3. Otherwise, it checks if the entity's world Y position falls between any two recorded heights relative to the camera's eye level (`eye[1]`); if so, `late` is set to 0, otherwise it is set to 2.

## Changing it
### Adjusting Frustum Culling Behavior
1. Modify the call to `Culling.frustumPlanes` within `FrameDataBuilder.build` if the projection or view matrix calculation needs adjustment.
2. If the culling logic needs to change, review the use of `Culling.sphereInFrustum` within the loop.

### Modifying Entity Sorting Priority
1. To change the sorting criteria for opaque entities, modify the comparison function used in `opaque.sort` within `FrameDataBuilder.build`.
2. To change the sorting criteria for transparent entities, modify the comparison function used in the final `transparent.sort` within `FrameDataBuilder.build`.

## Contracts & pitfalls
- The `opaque` list is sorted by `late` then ascending `distance` (nearest first).
- The `transparent` list is sorted by `late`, then ascending `order`, then descending `distance` (farthest first).
- `shadowCasters` includes entities that are candidates for shadow rendering but are not necessarily drawn in the main opaque/transparent passes.
- `FrameDataBuilder.splitByLevels` relies on `renderer.levelHeight` being correctly populated on entities for level-based sorting to function.
- The `forProbe` flag dictates whether reflection-capable entities are processed; ensure this logic is correct if probe rendering behavior changes.

## Configuration
No configuration.
