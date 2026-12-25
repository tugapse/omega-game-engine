# FrameData (`src/core/render/frame-data.ts`)

This file defines the `FrameData` structure, which encapsulates all necessary rendering information—camera, visible entities sorted by layer, and lights—that is computed once per frame and shared across rendering passes.

## Look here to
- How to structure the data passed between rendering passes (e.g., opaque vs. transparent lists).
- Where the logic for determining which entities are visible in the current frame resides.
- How to modify the sorting criteria for transparent entities (e.g., changing distance sorting).
- How to include or exclude shadow casters in the final frame data.
- Where to find the `FrameData` interface definition.

## Not here
- The definition of `Camera` or `Scene` objects themselves (see `/entities/entities.md` or related entity files).
- The implementation details of spatial querying (see `/index.md`).
- The specific properties of `Light` objects (see `/entities/lights/light.md`).

## How it works
### Building FrameData
1. The `FrameDataBuilder.build` method starts by calculating the `viewProjection` matrix using `camera.projectionMatrix` and `camera.viewMatrix`.
2. It then computes the frustum planes using `Culling.frustumPlanes`.
3. It iterates over entities, either using the spatial index (`index.query([planes])`) if enabled, or iterating over all `scene.objects`.
4. Inside the loop, entities are filtered based on `active`, `show`, and renderer properties (e.g., `renderer.castShadows`, `renderer.shadowOnly`).
5. Entities are categorized into `skybox`, `shadowCasters`, `opaque`, or `transparent` based on `renderer.renderLayer`.
6. For transparent entities, `renderer.prepareView` is called, and distance/level height is recorded.
7. For opaque entities, distance and `late` draw order are recorded.
8. After iteration, `opaque` entities are sorted by `late` then `distance`.
9. If level heights were recorded, `FrameDataBuilder.splitByLevels` is called on the transparent drawables.
10. `transparent` entities are sorted by `late`, then `order`, then descending `distance`.
11. Finally, the method returns a `FrameData` object containing the collected lists, camera, time, and reflection status.

### Splitting Transparent Entities by Level
1. `FrameDataBuilder.splitByLevels` retrieves all recorded level heights from the `levels` map.
2. It iterates through the `Drawable` list.
3. If an entity has a recorded level, its `late` is set to 1.
4. Otherwise, it checks if the entity's Y position is between any recorded level heights relative to the camera's Y position (`eye[1]`); if so, `late` is set to 0, otherwise it is set to 2.

## Changing it
### Modifying Transparent Entity Sorting
1. Modify the sorting logic within `FrameDataBuilder.build` for the `transparent` array.
2. Adjust the comparison function used in `transparent.sort(...)` to change the priority of `late`, `order`, or `distance`.

### Implementing Level-Based Drawing for Opaque Entities
1. Modify `FrameDataBuilder.build` to record level information for opaque entities if necessary.
2. Update `FrameDataBuilder.splitByLevels` to handle opaque entities based on level height checks.

## Contracts & pitfalls
- The `opaque` list must be sorted by `late` then ascending `distance` to minimize overdraw.
- The `transparent` list must be sorted by `late`, then ascending `order`, then descending `distance` for correct blending.
- `shadowCasters` are collected regardless of frustum culling; the shadow pass must handle its own culling per light view.
- If `cull` is true, the iteration relies on the spatial index (`index.query([planes])`) being correctly populated by `index.sync(scene.objects)`.
- The `splitByLevels` logic relies on the camera's Y position (`eye[1]`) being the correct reference point for level checks.

## Configuration
No configuration.
