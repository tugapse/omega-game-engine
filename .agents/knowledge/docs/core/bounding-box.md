# BoundingBox and BoundingSphere (`src/core/bounding-box.ts`)

This file defines concrete data structures, `BoundingBox` and `BoundingSphere`, used to represent spatial volumes in 3D space, both inheriting serialization capabilities.

## Look here to
- How do I calculate the dimensions (width, height, depth) of a `BoundingBox`?
- What are the required parameters for creating a `BoundingSphere` instance?
- Where is the base serialization logic for these geometric types defined?

## Not here
- Logic for intersecting two bounding volumes: This file only defines the volumes themselves.
- Coordinate system definitions: These are assumed inputs to the constructors.

## How it works
### Creating a BoundingBox
1. Instantiate `BoundingBox` by providing six coordinates: `min_x`, `max_x`, `min_y`, `max_y`, `min_z`, `max_z`.
2. Access properties `width`, `height`, or `depth` to compute the dimension by subtracting the minimum coordinate from the maximum coordinate along that axis.

### Creating a BoundingSphere
1. Instantiate `BoundingSphere` by providing the center coordinates (`x`, `y`, `z`) and the `radius`.

## Changing it
### Modifying BoundingBox dimensions
1. Change the constructor signature of `BoundingBox` to accept different coordinate types (e.g., `Vector3`).
2. Update the getter logic for `width`, `height`, and `depth` if the underlying coordinate math changes.
3. Ensure `JsonSerializable` correctly handles the new types if they are used in serialization/deserialization.

### Adjusting BoundingSphere definition
1. Change the constructor parameters of `BoundingSphere` to accept different types for center or radius.
2. Verify that the `super("BoundingSphere")` call correctly sets the type identifier for serialization.

## Contracts & pitfalls
- `BoundingBox` relies on `JsonSerializable` from `./json-serializable` for serialization behavior.
- The getters (`width`, `height`, `depth`) assume `max_coordinate >= min_coordinate`; negative dimensions are possible if inputs violate this contract.
- `BoundingSphere` requires all input coordinates and the radius to be valid numbers.

## Configuration
No configuration.
