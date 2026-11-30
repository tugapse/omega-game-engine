## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **DependencyManager** | [src/managers/dependency-manager.ts](/src/managers/dependency-manager.ts) |

This component is responsible for bootstrapping the application's dependency injection system by registering all necessary classes, entities, materials, and shaders with the `ObjectInstanciator`. Its primary responsibility is to map string identifiers to concrete instantiation logic, ensuring that the SceneManager can correctly create complex objects throughout the application lifecycle.

It acts as a central configuration service, defining the blueprints for nearly every major component in the engine—from basic geometric primitives like [CubePrimitive](/primitives/cube-primitive.md) to complex behaviors like [TerrainBehaviour](/terrain/terrain-behaviour.md) and rendering systems like [SkyboxRenderer](/behaviours/renderers/skybox-renderer.md). This structure allows for decoupled, scalable component assembly.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `DependencyManager` | Class | Manages the registration of all system dependencies. |
| `registerDependencies()` | Method | Registers all necessary classes and their instantiation methods with the SceneManager's dependency injection system. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `registerDependencies` method iterates through various categories (Entities, Geometry, Shaders, Behaviours, Materials) and calls `ObjectInstanciator.addDependency` for each component. It provides a descriptive metadata object for each registration, detailing the component's name, type (using [ClassType](/enums/class-type.enum.md)), and path. It concludes by calling `Shader.preFetchFunctionsGlsl()` to prepare shaders.
- **Side Effects:** Mutates the global state of the `ObjectInstanciator` by adding dependency definitions.
- **Error Handling:** None explicitly documented; relies on the underlying `ObjectInstanciator` for registration success.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:**
    - [TerrainBehaviour](/terrain/terrain-behaviour.md)
    - [ColliderBehaviour](/physics/collider-behaviour.md)
    - [RigidBodyBehaviour](/physics/rigid-body-behaviour.md)
    - [TerrainVegetationBehaviour](/terrain/terrain-vegetation.md)
    - [TerrainGrassBehaviour](/terrain/terrain-grass.md)
    - [TerrainPebblesBehaviour](/terrain/terrain-pebbles.md)
    - [TerrainOutcropsBehaviour](/terrain/terrain-outcrops.md)
    - [TerrainErosionBehaviour](/terrain/terrain-erosion-rules.md)
    - [SkinnedMeshRendererBehaviour](/behaviours/renderer/skinned-mesh-renderer-behaviour.md)
    - [Animator](/behaviours/animation/animator.md)
    - [EntityBehaviour](/behaviours/entity-behaviour.md)
    - [MeshRendererBehaviour](/behaviours/renderers/mesh-renderer-behaviour.md)
    - [RendererBehaviour](/behaviours/renderer-behaviour.md)
    - [CameraFlyBehaviour](/behaviours/camera-fly-behaviour.md)
    - [SunBehaviour](/behaviours/sun-behaviour.md)
    - [RotateBehaviour](/behaviours/rotate-behaviour.md)
    - [SkyboxRenderer](/behaviours/renderers/skybox-renderer.md)
    - [Color](/core/color.md)
    - [Transform](/core/transform.md)
    - [MeshData](/core/mesh.md)
    - [CubePrimitive](/primitives/cube-primitive.md)
    - [PlanePrimitive](/primitives/plane-primitive.md)
    - [QuadPrimitive](/primitives/quad-primitive.md)
    - [SkyboxPrimitive](/primitives/skybox-primitive.md)
    - [SpherePrimitive](/primitives/sphere-primitive.md)
    - [TrianglePrimitive](/primitives/triangle-primitive.md)
    - [LitShader](/shaders/lit-shader.md)
    - [Shader](/shaders/shader.md)
    - [SkyboxShader](/shaders/skybox-shader.md)
    - [UnlitShader](/shaders/unlit-shader.md)
    - [ClassType](/enums/class-type.enum.md)
    - [SkyboxMaterial](/materials/skybox-material.md)
    - [Camera](/entities/camera.md)
    - [SceneEntity](/entities/entity.md)
    - [DirectionalLight](/entities/lights/directional-light.md)
    - [Light](/entities/lights/light.md)
    - [PointLight](/entities/lights/point-light.md)
    - [SpotLight](/entities/lights/spot-light.md)
    - [ColorMaterial](/materials/color-material.md)
    - [CubemapMaterial](/materials/cubemap-material.md)
    - [LitMaterial](/materials/lit-material.md)
    - [UnlitMaterial](/materials/unlit-material.md)