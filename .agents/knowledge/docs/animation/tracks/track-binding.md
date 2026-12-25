# TrackBinding (`src/animation/tracks/track-binding.ts`)

This file defines the `TrackBinding` class, which establishes a concrete link between an animation track's target property and the actual data structure on a `SceneEntity` or its components.

## Look here to
- How to resolve a `TrackBinding` given a root entity and an `AnimationTrack` definition.
- How to find the specific `SceneEntity` located at a given path within the scene graph.
- How to determine the path of names from one entity down to another within the scene graph.
- How to read the current animated value from a `TrackBinding` target.
- How to apply a new animated value to the target property via `write()`.

## Not here
- The definition of `SceneEntity` itself: see [entities/entity.md](/entities/entity.md).
- The definition of `AnimationTrack` or `TrackValue`: see `./animation-track.ts`.

## How it works
### Resolving a TrackBinding
1. Call `TrackBinding.resolve(root, track)` to find the binding.
2. `TrackBinding.entityAt(root, track.path)` is called first to locate the target entity. If null, return null.
3. If `track.component` is `TRANSFORM_COMPONENT`, determine the specific field ('localPosition', 'localRotation', etc.) and create a `TrackBinding` with `turnsEntity = true`.
4. If not a transform component, determine the `holder` object (either the entity itself or a behaviour found via `entity.behaviours`).
5. Traverse the path specified in `track.property` to find the final `holder` and `field`. If traversal fails, return null.
6. Create the `TrackBinding` and check if `binding.read()` is defined; if not, return null.

### Reading the Value
1. Call `TrackBinding.read()`.
2. This delegates to `TrackBinding.valueOf(this.holder[this.field])` to convert the raw target value into a `TrackValue`.

### Writing the Value
1. Call `TrackBinding.write(value)`.
2. If `this.turnsEntity` is true (i.e., binding to a transform), the value must be an array, and specific transform methods (`setLocalPosition`, etc.) are called on `this.entity.transform`.
3. Otherwise, if `value` is not an array, it attempts a direct assignment if types match.
4. If `value` is an array, it checks if the `holder` has parts defined via `TrackBinding.partsOf(current)`. If so, it updates parts; otherwise, it updates array indices directly.

## Changing it
### Changing how Transform properties are bound
1. Modify the mapping object inside `TrackBinding.resolve` to include new properties for `TRANSFORM_COMPONENT`.
2. Update the logic within `TrackBinding.write` to handle the new field names if they require specific setter calls on `this.entity.transform`.

### Modifying how nested properties are accessed
1. Adjust the logic within `TrackBinding.resolve` to change how `holder` is determined when `track.component` is not `ENTITY_COMPONENT`.
2. Update the path traversal logic in `TrackBinding.resolve` if the structure of `track.property` needs to change.

## Contracts & pitfalls
- `TrackBinding.resolve` relies on `track.path` correctly identifying an entity reachable from `root` via `TrackBinding.entityAt`.
- `TrackBinding.write` assumes that if `turnsEntity` is true, the input `value` is an array of length 3 for position/rotation or 3 for scale.
- `TrackBinding.valueOf` assumes that if a value is an object, it must conform to the structure defined in `PARTS` to be considered animatable, otherwise it attempts to map parts.
- `TrackBinding.entityAt` relies on `SceneEntity.transform.children` containing entities whose `parentEntity` matches the path segment name.

## Configuration
No configuration.
