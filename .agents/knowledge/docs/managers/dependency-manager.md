# DependencyManager (`src/managers/dependency-manager.ts`)

This file is responsible for registering all core classes, entities, behaviours, and materials into the global `ObjectInstanciator` system for dependency injection.

## Look here to
- How do I register a new custom entity or behaviour type with the system?
- Where are all the pre-defined materials (e.g., `LitMaterial`, `ColorMaterial`) registered?
- Which behaviours are responsible for terrain generation and modification?
- How is the `ObjectInstanciator` populated with all scene components?
- What specific shaders are available for registration?

## Not here
- The implementation details of any registered class (e.g., how `SceneEntity` works).
- The specific logic for terrain generation (e.g., `TerrainBehaviour` logic, found in [terrain/terrain-behaviour.md](/terrain/terrain-behaviour.md)).
- The rendering pipeline execution order (handled by other systems).
- The definition of the `Transform` structure itself ([core/transform.md](/core/transform.md) - *Note: Transform definition is implied by usage, not explicitly shown in manifest*).

## How it works
### Registering Core Entities and Transforms
1. `ObjectInstanciator.addDependency` is called for `SceneEntity`, providing a factory function `(name: string, transform?: Transform) => new SceneEntity(name, transform)`.
2. Dependencies for `Camera`, `Light`, `PointLight`, `SpotLight`, and `DirectionalLight` are registered using their respective `instanciate` methods.
3. `Color` and `Transform` are registered with simple factory functions.

### Registering Geometry Primitives
1. `ObjectInstanciator.addDependency` is called for each primitive (`CubePrimitive`, `PlanePrimitive`, etc.), using their `instanciate` method.

### Registering Shaders
1. `ObjectInstanciator.addDependency` is called for base and specialized shaders (`Shader`, `SkyboxShader`, `LitShader`, etc.), using their `instanciate` method.
2. After all shader registrations, `Shader.preFetchFunctionsGlsl()` is called to prepare shaders.

### Registering Behaviours
1. Base behaviours (`EntityBehaviour`, `RendererBehaviour`) are registered.
2. Specific behaviours (e.g., `TerrainBehaviour`, `WaterBehaviour`, `CameraFlyBehaviour`) are registered using their `instanciate` method.
3. UI behaviours are registered in a loop over a predefined list, using `UiCanvas.instanciate` and similar methods.
4. Physics behaviours (`RigidBodyBehaviour`, `ColliderBehaviour`) are registered.
5. Audio filters are registered via `AudioFilterRegistry.registerAll()`.

### Registering Materials
1. Materials (`ColorMaterial`, `LitMaterial`, `GraphMaterial`, etc.) are registered using their `instanciate` method or a simple constructor call.

## Changing it
### Adding a new Entity Type
1. Define the new entity class and its instantiation method.
2. Call `ObjectInstanciator.addDependency` within `registerDependencies()` using the new class's `instanciate` method and providing the necessary metadata (`name`, `type`, `path`, `description`).

### Adding a new Behaviour Type
1. Define the new behaviour class and its instantiation method.
2. Call `ObjectInstanciator.addDependency` within `registerDependencies()` using the new class's `instanciate` method and providing the correct `ClassType` from [enums/class-type.enum.md](/enums/class-type.enum.md).

### Registering a new Material
1. Define the new material class and its instantiation method.
2. Call `ObjectInstanciator.addDependency` within `registerDependencies()` using the new material's `instanciate` method and setting `type` to `ClassType.Material`.

## Contracts & pitfalls
- All registered dependencies rely on the `ObjectInstanciator` being available and functional when `registerDependencies()` is called.
- The `ClassType` enum must accurately reflect the role of the registered component for downstream systems to function correctly.
- `Shader.preFetchFunctionsGlsl()` must be called after all shader dependencies are registered to ensure all shaders are known to the system.
- The UI registration relies on a hardcoded array (`ui`), so adding new UI elements requires modifying this array.

## Configuration
No configuration.
