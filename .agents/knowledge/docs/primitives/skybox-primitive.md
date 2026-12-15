# SkyboxPrimitive (`primitives/skybox-primitive.ts`)

This file defines `SkyboxPrimitive`, a specialized cube primitive that inherits from `CubePrimitive` and is intended for rendering skyboxes, typically requiring specific rendering state changes like face culling.

## Look here to
- How do I create a new `SkyboxPrimitive` instance with a specific size?
- What is the difference between `SkyboxPrimitive` and `CubePrimitive`?
- Where can I find the base implementation for cube primitives?

## Not here
- The specific rendering state changes (like culling) required for skyboxes are not defined here; they are handled by the rendering context or shader setup.
- The implementation details of the base `CubePrimitive` are located in [primitives/cube-primitive.md](/primitives/cube-primitive.md).

## How it works
### Instantiating SkyboxPrimitive
1. Call `SkyboxPrimitive.instanciate()` to create a new instance, which internally calls `new SkyboxPrimitive()`.
2. The `constructor(size: number = 2.0)` is called, which delegates to `super(size)` to initialize the base `CubePrimitive` with the specified size.

## Changing it
### Changing the default skybox size
1. Modify the default value in the `constructor` signature from `2.0` to the desired size.
2. Ensure any calling code that relies on the default size is updated if the change breaks assumptions.

## Contracts & pitfalls
- The `SkyboxPrimitive` relies on `CubePrimitive` to handle the core geometry and size initialization via `super(size)`.
- The `instanciate` method currently ignores any provided vertices, normals, UVs, or indices, always returning a new instance initialized with default geometry.

## Configuration
No configuration.
