# DependencyManager (`src/managers/dependency-manager.ts`)

This file is responsible for registering all core classes, entities, behaviours, and materials into the global `ObjectInstanciator` system for dependency injection.

## Look here to
- How do I register a new custom entity or behaviour type with the system?
- Where are all the available rendering behaviours (e.g., `MeshRendererBehaviour`, `SkinnedMeshRendererBehaviour`) defined for injection?
- What are the specific instantiation methods used for core components like `Camera` or `Transform`?
- How can I ensure all audio filters are registered upon system initialization?
- Which materials are available for use with different shader types (e.g., `LitMaterial` vs `UnlitMaterial`)?

## Not here
- The detailed logic of any specific entity or behaviour (e.g., how `TerrainBehaviour` calculates height).
- The implementation details of the `ObjectInstanciator` itself ([core/object-instanciator.md](/core/object-instanciator.md)).
- The specific rendering pipeline steps (e.g., how `PostProcessVolume` applies effects).
- The definition of the `ClassType` enum values ([enums/class-type.enum.md](/enums/class-type.enum.md)).

## How it works
### Registering Core Entities and Transforms
1. `ObjectInstanciator.addDependency` is called for `SceneEntity`, providing a factory function to instantiate it with a name and optional `Transform`.
2. `ObjectInstanciator.addDependency` is called for `Camera`, using `Camera.instanciate` as the factory.
3. Dependencies for various lights (`Light`, `PointLight`, `SpotLight`, `DirectionalLight`) are registered using their respective `instanciate` methods.
4. `Color` and `Transform` are registered, with `Transform` receiving metadata about its role in 3D space.

### Registering Geometry Primitives
1. `ObjectInstanciator.addDependency` is called for each primitive (`CubePrimitive`, `PlanePrimitive`, etc.) using its `instanciate` method, registering it as a `Mesh` type.

### Registering Shaders
1. `ObjectInstanciator.addDependency` registers all shader types (`Shader`, `LitShader`, `SpriteShader`, etc.) using their `instanciate` methods, defining their purpose within the rendering system.
2. `Shader.preFetchFunctionsGlsl()` is called at the end to prepare GLSL functions.

### Registering Behaviours
1. Behaviours are registered in groups (e.g., Physics, Terrain, UI).
2. For UI elements, an array `ui` is iterated over, and `ObjectInstanciator.addDependency` is called for each, using its `instanciate` method.
3. `AudioFilterRegistry.registerAll()` is called to initialize all audio filters.

### Registering Materials
1. Materials (`ColorMaterial`, `LitMaterial`, etc.) are registered, specifying their type and path.

## Changing it
### Adding a new Behaviour Type
1. Create the new behaviour class and ensure it has an `instanciate` method.
2. Add a new `ObjectInstanciator.addDependency` call within `registerDependencies()` for the new behaviour, specifying its `ClassType` and path.
3. If the behaviour relies on specific systems (e.g., physics), ensure those dependencies are also registered or available.

### Registering a new Primitive Mesh
1. Create the new primitive class and ensure it has an `instanciate` method.
2. Add a new `ObjectInstanciator.addDependency` call for the new primitive under the "Geometry" section, setting its `ClassType` to `ClassType.Mesh`.

## Contracts & pitfalls
- The system relies on the `ObjectInstanciator` being the single source of truth for component creation; all components must be registered here if they are to be injected.
- Factory functions provided to `addDependency` must correctly handle input parameters (e.g., `Transform` for `SceneEntity`).
- The `AudioFilterRegistry.registerAll()` call must execute before any audio system attempts to use filters.
- `Shader.preFetchFunctionsGlsl()` must be called to ensure shaders are ready for runtime use.

## Configuration
No configuration.
