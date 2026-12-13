# SkyboxPrimitive (`primitives/skybox-primitive.ts`)

This file defines `SkyboxPrimitive`, a specialized cube primitive that inherits from `CubePrimitive` and is intended for rendering skybox geometry, typically requiring specific rendering state changes like face culling.

## Look here to
- How do I create a new `SkyboxPrimitive` instance with a specific size?
- What is the difference between `SkyboxPrimitive` and `CubePrimitive`?
- Where should I modify the default size of the skybox cube?
- How is the static `instanciate` method implemented?

## Not here
- The core geometry definition or rendering logic for the cube: handled by `CubePrimitive` ([./cube-primitive.md](/primitives/cube-primitive.md)).
- The specific shaders or rendering state required for skybox rendering: external to this primitive definition.

## How it works
### Instantiating a SkyboxPrimitive
1. Call `SkyboxPrimitive.instanciate()` (which returns a new `SkyboxPrimitive` instance).
2. Alternatively, call `new SkyboxPrimitive(size)` where `size` defaults to 2.0 if not provided.
3. The constructor calls `super(size)` to initialize the inherited `CubePrimitive`.

## Changing it
### Changing the default skybox size
1. Modify the default value in the `constructor` signature: `constructor(size: number = X.X)`.
2. No other files appear to need modification based on this component's definition.

## Contracts & pitfalls
- The `SkyboxPrimitive` relies on `CubePrimitive` for its base geometry and behavior.
- The static `instanciate` method currently ignores any optional arguments passed to it, always returning a default instance.

## Configuration
No configuration.
