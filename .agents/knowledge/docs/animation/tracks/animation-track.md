# AnimationTrack (`animation/tracks/animation-track.ts`)

This file defines the data structures (`AnimationKey`, `AnimationTrack`) used to represent animation data, which is essentially a set of property keyframes for an entity or its components.

## Look here to
- What are the valid types for animation values (`TrackValue`)?
- How is the interpolation between keyframes defined (`KeyEase`)?
- Where are the constants for component types like 'Transform' or 'Entity' defined?
- What structure must an `AnimationTrack` adhere to when loading animation data?

## Not here
- The runtime logic for applying these tracks to an entity.
- The file format parsing logic for `.anim` files.

## How it works
### Defining Animation Data Structures
1. Data is structured around `AnimationTrack`, which contains a `path` (hierarchy), a `component` type, a specific `property` string, and an array of `keys`.
2. Each `AnimationKey` holds a `time`, a `value` (`TrackValue`), and an `ease` type (`KeyEase`) defining the transition to the next key.

### Component Identification
1. The constants `TRANSFORM_COMPONENT` and `ENTITY_COMPONENT` provide predefined string identifiers for component types used within `AnimationTrack.component`.

## Changing it
### Modifying supported animation value types
1. Update the `TrackValue` type definition in `animation/tracks/animation-track.ts` to include the new type.
2. Ensure any consuming code that reads `AnimationTrack` is updated to handle the new type correctly.

### Adding a new component type
1. Define a new constant for the component type (e.g., `NEW_COMPONENT_COMPONENT`) in `animation/tracks/animation-track.ts`.
2. Update any system that validates or processes `AnimationTrack` to recognize this new component string.

## Contracts & pitfalls
- The `path` array in `AnimationTrack` defines the hierarchy from the Animator down to the animated entity; an empty array means the Animator's own fields.
- The `turn` property on `AnimationTrack` is optional and specifically controls rotation interpolation behavior ('shortest').
- `TrackValue` must be one of `number`, `boolean`, `string`, or `number[]`.

## Configuration
No configuration.
