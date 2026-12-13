# DependencyManager (`src/managers/dependency-manager.ts`)

This file is responsible for registering all core classes, behaviours, primitives, shaders, and materials with the `ObjectInstanciator` for dependency injection.

## Look here to
- How do I register a new custom entity type with the system?
- Where is the list of all available rendering behaviours defined?
- Which classes are available for instantiation via `ObjectInstanciator`?
- How can I ensure shaders are pre-fetched for WebGL?
- What are the specific instantiation methods used for built-in entities like `Camera`?

## Not here
- The runtime logic for how a `SceneEntity` behaves (see [entities/entity.md](/entities/entity.md)).
- The specific implementation details of a `TerrainBehaviour` (see [terrain/terrain-behaviour.md](/terrain/terrain-behaviour.md)).
- The rendering pipeline execution order (this file only registers components).
- The definition of the `ClassType` enum values (see [enums/class-type.enum.md](/enums/class-type.enum.md)).

## How it works
### Registering Core Entities and Transforms
1. `ObjectInstanciator.addDependency` is called for `SceneEntity`, providing a factory function `(name: string, transform?: Transform) => new SceneEntity(name, transform)`.
2. `ObjectInstanciator.addDependency` is called for `Camera`, using `Camera.instanciate` as the factory.
3. Dependencies for various lights (`Light`, `PointLight`, `SpotLight`, `DirectionalLight`) are registered using their respective `instanciate` methods.
4. `Color` and `Transform` are registered with simple factory functions.

### Registering Geometry Primitives
1. `ObjectInstanciator.addDependency` is called for each primitive (`CubePrimitive`, `PlanePrimitive`, etc.), using its `instanciate` method as the factory.

### Registering Shaders
1. `ObjectInstanciator.addDependency` is called for base and specific shaders (`Shader`, `LitShader`, `SkyboxShader`, `UnlitShader`), using their `instanciate` methods.
2. After all registrations, `Shader.preFetchFunctionsGlsl()` is called to prepare shaders.

### Registering Behaviours and Materials
1. `ObjectInstanciator.addDependency` is called for every Behaviour (e.g., `TerrainBehaviour`, `RigidBodyBehaviour`, `CameraFlyBehaviour`), using their `instanciate` methods.
2. Dependencies for Materials (`ColorMaterial`, `LitMaterial`, etc.) are registered, sometimes using a simple factory function (`() => new SkyboxMaterial()`).

## Changing it
### Adding a new Entity Type
1. Define the new class and its instantiation method.
2. Call `ObjectInstanciator.addDependency` within `registerDependencies()`, providing the class name, the instantiation function, and the required metadata object (name, type, path, description).

### Adding a new Primitive Mesh
1. Define the new primitive class and its `instanciate` method.
2. Call `ObjectInstanciator.addDependency` for the new primitive, following the pattern used for `CubePrimitive` or `SpherePrimitive`.

### Adding a new Behaviour
1. Define the new behaviour class and its `instanciate` method.
2. Call `ObjectInstanciator.addDependency` for the new behaviour, ensuring the correct `ClassType` is used in the metadata.

## Contracts & pitfalls
- The system relies entirely on the `ObjectInstanciator` to resolve dependencies; any unregistered class will fail instantiation.
- Factory functions must correctly return an instance of the intended class.
- `Shader.preFetchFunctionsGlsl()` must be called after all shader dependencies are registered to ensure all necessary shaders are known to the system.
- The metadata provided to `ObjectInstanciator` (especially `type` and `path`) must accurately reflect the class for correct system routing.

## Configuration
No configuration.
