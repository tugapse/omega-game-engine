# DependencyManager (`src/managers/dependency-manager.ts`)

This file is responsible for initializing the global `ObjectInstanciator` by registering every core class, entity, behaviour, and material available in the system.

## Look here to
- How do I register a new custom behaviour type with the system?
- Where are all the predefined entities (like Camera, Light) registered for injection?
- What is the correct way to register a class that requires no arguments for instantiation?
- Which specific shaders are available for dependency injection?
- How are UI elements registered into the dependency system?

## Not here
- The actual logic for how `SceneEntity` or `Camera` operates is defined in their respective files ([entities/entity.ts](/entities/entity.md), [entities/camera.ts](/entities/camera.md)).
- The implementation details of how a `LitMaterial` calculates lighting are in [materials/lit-material.ts](/materials/lit-material.md).
- The runtime flow of terrain generation is detailed in [terrain/terrain-behaviour.ts](/terrain/terrain-behaviour.md).

## How it works
### Registering Core Entities and Transforms
1. `ObjectInstanciator.addDependency` is called for `SceneEntity`, providing a factory function to instantiate it with a name and optional `Transform`.
2. Dependencies for `Camera`, `Light`, `PointLight`, `SpotLight`, and `DirectionalLight` are registered using their respective `instanciate` methods.
3. Core types like `Color` and `Transform` are registered, with `Transform` receiving a factory function to ensure a new instance is created.

### Registering Geometry Primitives
1. `ObjectInstanciator.addDependency` is used for primitives (`CubePrimitive`, `PlanePrimitive`, etc.), registering their `instanciate` methods.

### Registering Shaders
1. All shader types (`Shader`, `LitShader`, `SpriteShader`, etc.) are registered using their `instanciate` methods.
2. After all shader dependencies are registered, `Shader.preFetchFunctionsGlsl()` is called to prepare GLSL functions.

### Registering Behaviours
1. Base behaviours (`EntityBehaviour`, `RendererBehaviour`) are registered first.
2. Specific behaviours (e.g., `TerrainBehaviour`, `RigidBodyBehaviour`, `CameraFlyBehaviour`) are registered using their `instanciate` methods.
3. UI behaviours are registered via a loop iterating over a predefined array (`ui`).
4. Audio filters are initialized by calling `AudioFilterRegistry.registerAll()`.

### Registering Materials
1. Materials (`ColorMaterial`, `LitMaterial`, `CubemapMaterial`, etc.) are registered, some using `instanciate` and one (`SkyboxMaterial`) using a factory function.

## Changing it
### Adding a new Entity Type
1. Create the new entity class and ensure it has an `instanciate` method or a suitable factory function.
2. Call `ObjectInstanciator.addDependency` within `registerDependencies()` using the new class/factory, providing the correct `ClassType` and path.

### Adding a new Behaviour
1. Ensure the new behaviour class implements `EntityBehaviour` or `RendererBehaviour`.
2. Add a corresponding entry to the `ObjectInstanciator.addDependency` calls, specifying its path and description.

### Adding a new Material Type
1. Implement the new material class and its `instanciate` method.
2. Add a new `ObjectInstanciator.addDependency` call under the "Materials" section, assigning the correct `ClassType.Material`.

## Contracts & pitfalls
- The `ObjectInstanciator` relies on the provided `ClassType` enum values being correct for each registered component.
- The `Transform` dependency is registered as a factory, meaning every request for `Transform` will receive a fresh instance.
- The `AudioFilterRegistry.registerAll()` call must be placed before any audio components rely on the registered filters.
- `Shader.preFetchFunctionsGlsl()` must be called at the end of `registerDependencies` to ensure shaders are ready for use.

## Configuration
No configuration.
