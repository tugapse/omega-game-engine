# BoundingBox and BoundingSphere (`src/core/bounding-box.ts`)

This file defines the data structures for representing 3D spatial extents, specifically `BoundingBox` and `BoundingSphere`, which inherit serialization capabilities.

## Look here to
- How to calculate the dimensions (width, height, depth) of a `BoundingBox`.
- Where to define a new spatial representation object for use in geometry calculations.
- How to ensure a spatial object can be serialized/deserialized using `JsonSerializable`.

## Not here
- Logic for intersecting two bounding volumes; this file only defines the volumes themselves.
- Coordinate system definitions or transformations; these are external to the structure definitions.

## How it works
### Instantiating BoundingBox
1. A `BoundingBox` is instantiated by providing six coordinate values: `min_x`, `max_x`, `min_y`, `max_y`, `min_z`, and `max_z`.
2. The constructor calls `super("BoundingBox")` from `JsonSerializable`.
3. Accessors (`width`, `height`, `depth`) are computed properties derived from the stored min/max coordinates.

### Instantiating BoundingSphere
1. A `BoundingSphere` is instantiated by providing center coordinates (`x`, `y`, `z`) and a `radius`.
2. The constructor calls `super("BoundingSphere")` from `JsonSerializable`.

## Changing it
### Modifying BoundingBox dimensions
1. Change the constructor parameters or internal properties of `BoundingBox` if the required coordinates change.
2. Update the getter logic (`width`, `height`, `depth`) if the definition of dimension changes (e.g., using absolute values).

### Adding a new spatial primitive
1. Define a new class extending `JsonSerializable`.
2. Implement the constructor, ensuring it calls `super()` with a unique type string.
3. Add necessary getters or methods to the new class as required by downstream consumers.

## Contracts & pitfalls
- `BoundingBox` requires six specific numeric inputs (`min_x` through `max_z`) to be correctly initialized.
- `BoundingSphere` relies on the input `radius` being non-negative for meaningful geometric use.
- Both classes must correctly implement the serialization contract inherited from `JsonSerializable`.

## Configuration
No configuration.
