# RapierValues (`src/physics/rapier-values.ts`)

This file provides static helper methods within the `RapierValues` class to convert array-like structures into 3D vector and quaternion objects suitable for Rapier integration.

## Look here to
- How to convert a 3-element array into a Rapier 3D vector object.
- How to convert a 4-element array into a Rapier quaternion object.
- Where to find the utility for creating vector or rotation objects from raw arrays.

## Not here
- Core physics simulation logic: This file only handles data structure conversion.
- Rapier engine interaction: No direct calls to the Rapier library are present here.

## How it works
### Converting array to vector
1. Call `RapierValues.vector(a)` passing an array-like structure `a`.
2. The function extracts `a[0]`, `a[1]`, and `a[2]` to construct and return a `{x, y, z}` object.

### Converting array to rotation
1. Call `RapierValues.rotation(a)` passing an array-like structure `a`.
2. The function extracts `a[0]`, `a[1]`, `a[2]`, and `a[3]` to construct and return a `{x, y, z, w}` object.

## Changing it
### Modifying vector creation
1. Change the implementation of `RapierValues.vector(a)` to handle different input array lengths or structures.
2. Ensure any calling code correctly provides an array-like structure with at least three elements.

### Modifying quaternion creation
1. Change the implementation of `RapierValues.rotation(a)` to handle different input array lengths or structures.
2. Ensure any calling code correctly provides an array-like structure with at least four elements.

## Contracts & pitfalls
- Input arrays must conform to the expected length: `vector` expects at least 3 elements; `rotation` expects at least 4 elements.
- The returned objects must strictly adhere to the `{x, y, z}` or `{x, y, z, w}` structure for downstream physics consumers.

## Configuration
No configuration.
