# FrameData (`src/core/render/frame-data.ts`)

This file defines the `FrameData` interface and the `buildFrameData` function, which structures all necessary scene information—camera, visible entities by rendering layer, and lights—for a single rendering frame.

## Look here to
- determine the list of entities visible for the opaque pass, sorted nearest first.
- find out how to include or exclude frustum culling when building frame data.
- see which entities are designated as shadow casters for the frame.
- understand the structure of the data passed to the rendering pipeline for one frame.

## Not here
- The definition of `Camera` or `Scene` objects ([entities/entities.md]).
- The specific properties of a `Light` ([entities/lights/light.md]).
- The implementation details of culling logic ([./culling.md]).

## How it works
### Building FrameData
1. Calculate the `viewProjection` matrix using `camera.projectionMatrix` and `camera.viewMatrix`.
2. Derive the `frustumPlanes` from the `viewProjection` matrix.
3. Filter `scene.objects` to find active and visible entities (`visible`).
4. Map these entities to include their renderer and distance from the camera eye.
5. Filter this list to only include entities possessing a renderer (`withRenderer`).
6. Apply the `inView` check (which uses `cull` and `sphereInFrustum`) to filter entities based on frustum visibility.
7. Group the filtered entities by `RenderLayer` using the `layer` helper.
8. Construct and return the `FrameData` object, sorting opaque entities nearest first and transparent entities farthest first.

## Changing it
### Modifying entity sorting order
1. Adjust the sorting logic within the `opaque` list construction in `buildFrameData` to change the distance comparison.
2. If changing the sorting affects blending, ensure the `transparent` list sorting (`b.distance - a.distance`) remains correct for farthest-first rendering.

## Contracts & pitfalls
- The `opaque` list must be sorted nearest first (`a.distance - b.distance`) to minimize overdraw.
- The `transparent` list must be sorted farthest first (`b.distance - a.distance`) for correct blending.
- Shadow casters are filtered to exclude `RenderLayer.SKYBOX` entities.
- Frustum culling relies on the `worldBounds` method on the entity's renderer and the `sphereInFrustum` check against the calculated `planes`.

## Configuration
No configuration.
