## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **instantiateModel** | [src/model/model-instantiator.ts](/src/model/model-instantiator.ts) |

This component is responsible for taking raw model data, loaded from a specified URI, and transforming it into a functional, hierarchical structure of `SceneEntity` objects within a rendering environment. Its primary responsibility is to parse the structural information (nodes, transforms, meshes, materials, animations) from the model file and instantiate the corresponding game/scene entities.

It serves as a crucial service layer within the application architecture, bridging the gap between static asset data (like `ModelData`) and the dynamic runtime scene graph. It utilizes various rendering behaviours, such as [MeshRendererBehaviour](/src/behaviours/renderer/mesh-renderer-behaviour.ts) and [SkinnedMeshRendererBehaviour](/src/behaviours/renderer/skinned-mesh-renderer-behaviour.ts), and relies on resource management provided by [Resources](/src/core/resources/resources.ts) to correctly load textures and materials.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `InstantiateModelOptions` | Interface | Defines optional parameters for model instantiation, including a name, a target scene, and a custom texture resolution function. |
| `instantiateModel` | Function | Asynchronously loads a model from a URI, creates the root and all constituent entities, applies transforms, and attaches necessary rendering behaviours. Returns the root entity and an array of all created entities. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The function first loads `ModelData` using the `Resources` service. It then builds the entity hierarchy by creating a root entity and iterating over model nodes to create child entities, setting their local transforms and parent relationships. Materials are created concurrently using `createMaterial`, which handles texture loading based on material properties and the provided `resolveImage` function. Finally, it iterates through nodes again to attach the appropriate renderer (`MeshRendererBehaviour` or `SkinnedMeshRendererBehaviour`) to each entity, linking it to the correct material and mesh data. If animations are present, an `Animator` behaviour is added to the root.
- **Side Effects:** Mutates the external state by creating and adding `SceneEntity` objects to the provided `options.scene` if one is supplied. It interacts with the rendering context (`gl`) to create resources like textures and shaders.
- **Error Handling:** The `createMaterial` function includes a warning mechanism (`console.warn`) if a texture path specified in the model data cannot be resolved via the `resolveImage` function. Fallbacks are used for textures (e.g., defaulting to `BuiltinTextures.white` if the main texture fails to load).

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [Animator](/src/animation/animator.ts), [MeshRendererBehaviour](/src/behaviours/renderer/mesh-renderer-behaviour.ts), [SkinnedMeshRendererBehaviour](/src/behaviours/renderer/skinned-mesh-renderer-behaviour.ts), [Color](/src/core/color.ts), [Mesh](/src/core/mesh.ts), [BuiltinTextures](/src/core/resources/builtin-textures.ts), [Resources](/src/core/resources/resources.ts), [ModelData](/src/core/model/model-data.ts), [ModelImage](/src/core/model/model-data.ts), [ModelMaterial](/src/core/model/model-data.ts), [SceneEntity](/src/entities/entity.ts), [Scene](/src/entities/scene.ts), [LitMaterial](/src/materials/lit-material.ts), [LitShader](/src/shaders/lit-shader.ts).