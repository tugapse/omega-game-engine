# EmissionShape (`src/particles/emission-shape.ts`)

This file provides static methods to sample a position (`at`) and direction (`way`) for a particle based on a defined `ParticleShape`.

## Look here to
- How to sample a particle position and direction for a specific `ParticleShapeType`?
- What is the logic for sampling a particle from a Sphere or Hemisphere?
- How is the direction modified when `shape.randomness` is greater than zero?
- Where is the logic for sampling a particle from a Cone defined?
- How does the `toFace` method select which face of a box to place the particle on?

## Not here
- The definition of `ParticleShape` or `ParticleShapeType` is in [./particle-settings.md](/src/particles/particle-settings.md).
- The implementation of vector math operations like `vec3.set` is handled by `gl-matrix`.

## How it works
### Sampling a particle shape
1. Call `EmissionShape.sample(shape, random, at, way)`.
2. The code enters a `switch` statement based on `shape.type`.
3. For `Sphere` or `Hemisphere`, it calls `EmissionShape.anywhere(shape.flat, random, way)` and adjusts `way` if it is a `Hemisphere`.
4. For `Cone`, it calculates position (`at`) and direction (`way`) based on `shape.radius`, `shape.angle`, and random values.
5. For `Box`, it generates random coordinates within the box dimensions for `at` and potentially calls `EmissionShape.toFace` if `shape.surface` is true.
6. For `Circle`, it calculates position (`at`) and direction (`way`) using polar coordinates.
7. For `Edge`, it sets `at` based on `shape.width` and sets `way` to a fixed upward direction.
8. If `shape.randomness > 0`, it calls `EmissionShape.anywhere` again to get an `other` vector, interpolates `way` towards `other` using `vec3.lerp`, and normalizes the result.

### Sampling anywhere (Default/Fallback)
1. `EmissionShape.anywhere` is called, which generates a random direction vector (`out`) using spherical coordinates, potentially constrained to the XY plane if `flat` is true.

### Moving to a face (Box surface sampling)
1. `EmissionShape.toFace` calculates the areas of the three faces of the box.
2. It selects a face based on a random pick against the cumulative areas.
3. It sets the corresponding coordinate in `at` to $\pm$ half the dimension, scaled by a random side factor.

## Changing it
### Modifying Sphere/Hemisphere sampling behavior
1. Change the logic inside the `case ParticleShapeType.Sphere:` or `case ParticleShapeType.Hemisphere:` block in `EmissionShape.sample`.
2. If changing the radius scaling, ensure the logic correctly uses `shape.surface` vs `shape.flat`.

### Altering Cone direction calculation
1. Modify the calculation of `lean` or `side` within the `case ParticleShapeType.Cone:` block in `EmissionShape.sample`.
2. Note that the cone opens from the middle (straight up) to the edge, as described in the code comments.

### Changing Box surface selection bias
1. Modify the area calculation or the random selection logic within `EmissionShape.toFace`.
2. If changing the bias, ensure the logic correctly handles the `shape.flat` flag when calculating areas.

## Contracts & pitfalls
- The `at` and `way` vectors are modified in place by `EmissionShape.sample`.
- The `other` vector is a static, globally defined `vec3` instance used for randomness interpolation; do not modify its state outside of `EmissionShape.sample`.
- For `Hemisphere`, the direction `way[1]` is explicitly forced to be non-negative (`Math.abs(way[1])`) after the initial sampling.
- If `shape.randomness` is non-zero, the final `way` vector is normalized, which can change its magnitude from the initial calculation.

## Configuration
No configuration.
