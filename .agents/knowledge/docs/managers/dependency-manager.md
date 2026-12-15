# DependencyManager (`src/managers/dependency-manager.ts`)

This file is responsible for registering all core classes, entities, behaviours, and materials into the global `ObjectInstanciator` system to enable dependency injection across the application.

## Look here to
- How do I register a new custom entity type with the system?
- Where is the central place to define all available geometry primitives?
- Which behaviours are available for terrain generation (e.g., erosion, vegetation)?
- How do I ensure all shaders are pre-fetched for WebGL?
- What are the concrete implementations available for rendering meshes?

## Not here
- The specific logic for how `SceneEntity` or `Camera` operates: see [entities/entity.ts](/entities/entity.md) or [entities/camera.ts](/entities/camera.md).
- The detailed implementation of terrain generation rules: see [terrain/terrain-erosion-rules.ts](/terrain/terrain-erosion-rules.md).
- The specific rendering pipeline steps: see [behaviours/renderer/skinned-mesh-renderer-behaviour.ts](/behaviours/renderer/skinned-mesh-renderer-behaviour.md).
- The definition of the base `Shader` class: see [shaders/shader.ts](/shaders/shader.md).

## How it works
### Registering Core Entities and Transforms
1. `ObjectInstanciator.addDependency` is called for `SceneEntity` to register its constructor logic.
2. Dependencies for `Camera`, `Light`, `PointLight`, `SpotLight`, and `DirectionalLight` are registered using their respective `instanciate` methods.
3. `Color` and `Transform` are registered with their instantiation functions.

### Registering Geometry Primitives
1. `ObjectInstanciator.addDependency` is called for each primitive (`CubePrimitive`, `PlanePrimitive`, etc.) using their `instanciate` method to make them available for mesh data.

### Registering Shaders
1. Base shaders (`Shader`, `SkyboxShader`, `UnlitShader`, `LitShader`) are registered using their `instanciate` methods.
2. After all registrations, `Shader.preFetchFunctionsGlsl()` is called to prepare shaders.

### Registering Behaviours
1. Each specific behaviour (e.g., `TerrainBehaviour`, `RigidBodyBehaviour`, `CameraFlyBehaviour`) is registered via `ObjectInstanciator.addDependency`, linking its `instanciate` method to the dependency system.

### Registering Materials
1. Each material type (`ColorMaterial`, `LitMaterial`, etc.) is registered, either using its `instanciate` method or a direct constructor call.

## Changing it
### Adding a new Entity Type
1. Define the new entity class and its instantiation method.
2. Call `ObjectInstanciator.addDependency` within `registerDependencies()` using the new class/method, providing the required metadata (`name`, `type`, `path`).

### Adding a new Geometry Primitive
1. Implement the new primitive class and its `instanciate` method.
2. Call `ObjectInstanciator.addDependency` for the new primitive, specifying its `ClassType.Mesh` and path in `registerDependencies()`.

### Adding a new Behaviour
1. Implement the new behaviour class and its `instanciate` method.
2. Call `ObjectInstanciator.addDependency` in `registerDependencies()`, ensuring the correct `ClassType` and path are provided.

## Contracts & pitfalls
- All registered classes must expose a static `instanciate` method or a constructor that accepts the required arguments for `ObjectInstanciator.addDependency` to function correctly.
- The `ClassType` enum must accurately reflect the role of the registered component (Entity, Light, Material, etc.).
- The `ObjectInstanciator` relies on the provided `path` metadata for organizational purposes; ensure paths are consistent with the repository structure.
- The final call to `Shader.preFetchFunctionsGlsl()` must occur after all shader dependencies are registered.

## Configuration
No configuration.
