# FrameData (`core/render/frame-data.ts`)

This file defines the `FrameData` structure, which aggregates all necessary scene information—camera state, visible entities categorized by rendering pass, and active lights—required for a single rendering frame.

## Look here to
- How do I get the list of entities sorted correctly for opaque vs. transparent rendering?
- Where is the logic to determine which entities are visible within the camera frustum?
- How is the `FrameData` object constructed from a `Scene` and `Camera`?
- What entities are included in `shadowCasters` versus those in `opaque` or `transparent`?

## Not here
- The definition of `Camera` or `Scene` objects: These are defined elsewhere in the repository.
- The specific implementation of entity culling: This relies on functions like `sphereInFrustum` located in `./culling`.
- The definition of `RendererBehaviour` or `RenderLayer`: These are imported from sibling modules.

## How it works
### Building FrameData
1. Calculate the `viewProjection` matrix using `camera.projectionMatrix` and `camera.viewMatrix`.
2. Determine the camera frustum planes using `frustumPlanes(viewProjection, planes)`.
3. Filter the scene's objects to find active and visible entities (`visible`).
4. Map these entities to include their `RendererBehaviour` and calculate their distance from the camera's world position (`eye`).
5. Filter this list to only include entities possessing a renderer (`withRenderer`).
6. Define the `inView` predicate, which checks if an entity is within the frustum (unless `cull` is false).
7. Group entities by `RenderLayer` using the `layer` helper function.
8. Construct and return `FrameData`:
    - `opaque`: Entities in `RenderLayer.OPAQUE` that pass `inView`, sorted nearest first (`a.distance - b.distance`).
    - `transparent`: Entities in `RenderLayer.TRANSPARENT` that pass `inView`, sorted farthest first (`b.distance - a.distance`).
    - `shadowCasters`: Entities that have `castShadows` set to true and are not `RenderLayer.SKYBOX`.

## Changing it
### Adjusting Culling Behavior
1. Modify the `cull` parameter passed to `buildFrameData` to bypass frustum checks.
2. If changing the default behavior, update any call sites that currently rely on the default `cull = true`.

### Changing Sorting Order
1. Modify the sorting logic within the `opaque` or `transparent` assignment in `buildFrameData` to change the distance comparison (e.g., change `a.distance - b.distance` to `b.distance - a.distance`).

## Contracts & pitfalls
- The `opaque` list must be sorted nearest first for correct overdraw handling.
- The `transparent` list must be sorted farthest first for correct blending.
- `shadowCasters` explicitly excludes entities belonging to `RenderLayer.SKYBOX`.
- The `inView` check relies on `bounds` (a sphere) and the calculated `planes` from the camera's view projection.

## Configuration
No configuration.
