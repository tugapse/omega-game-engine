## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Scene** | [src/entities/scene.ts](/src/entities/scene.ts) |

The `Scene` class serves as the primary container and orchestrator for all elements within a 3D environment. Its core responsibility is to manage the lifecycle of all contained entities, handle scene-level state management (such as fog and rendering quality), and drive the main game loop operations, including initialization, updating, and drawing.

Architecturally, `Scene` functions as a high-level service or controller within the application's data model. It aggregates and controls collections of [SceneEntity](/src/entities/scene.ts), manages scene-specific behaviors via [SceneEntityBehaviour](/src/interfaces/scene-behaviour.md), and interfaces with the [RenderPipeline](/src/core/render.md) to handle all visual output.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `shadowmap` | Getter | Returns the shadow map associated with the scene's render pipeline. |
| `renderPipeline` | Getter | Returns the active `RenderPipeline` instance for the scene. |
| `sceneFog` | Property | The scene's fog configuration, an instance of `SceneFog`. |
| `isRunning` | Property | Boolean flag indicating if the scene's update loop is active. |
| `inEditMode` | Property | Boolean flag indicating if the scene is currently being edited within the editor. |
| `clearColor` | Property | The background color used when clearing the scene buffer. |
| `tag` | Property | The string tag identifying the scene entity. |
| `behaviours` | Property | An array containing all scene-specific behaviors attached to this scene. |
| `entityType` | Property | The numerical type identifier, fixed to `EntityType.SCENE`. |
| `objects` | Getter | Provides read-only access to the array of all `SceneEntity` instances in the scene. |
| `lights` | Getter | Filters and returns an array containing only `Light` entities present in the scene. |
| `applyQuality` | Method | Applies a `RenderQuality` preset to the entire scene, updating the render pipeline and all terrain-aware behaviors. |
| `applyTerrainQuality` | Method | Iterates through all entities and applies a specific `TerrainQuality` to any behavior that supports it. |
| `initialize` | Method | Overridden method to initialize all contained entities. |
| `update` | Method | Overridden method to advance the state of the scene and its active entities based on elapsed time. |
| `draw` | Method | Overridden method responsible for rendering the scene using the configured render pipeline. |
| `addEntity` | Method | Adds a new `SceneEntity` to the scene, initializing it and linking it to the scene context. |
| `removeEntity` | Method | Removes an existing `SceneEntity` from the scene, ensuring it is destroyed first. |
| `addBehaviour` | Method | Adds a new `SceneEntityBehaviour` to the scene, initializing it and setting the scene as its parent. |
| `setGlRenderingContext` | Method | Sets the underlying `WebGL2RenderingContext` for the scene and notifies dependent behaviors and the render pipeline. |
| `holdResource` | Method | Registers a `ResourceHandle` to ensure it remains alive as long as the scene exists. |
| `destroy` | Method | Cleans up all resources, entities, and the render pipeline associated with the scene. |
| `fromJson` | Method | Deserializes the scene's state from a `JsonSerializedData` object, reconstructing entities and pipeline state. |
| `toJsonObject` | Method | Serializes the current state of the scene, including entities, render pipeline data, and resource mappings, into a `JsonSerializedData` object. |
| `getEntitieByName` | Method | Searches the scene for a `SceneEntity` matching a given name. |
| `getEntitieClassByName` | Method | Searches the scene for a `SceneEntity` matching a given class name. |
| `getEntitiesClassByName` | Method | Filters and returns all `SceneEntity` instances matching a specified class name. |
| `getEntitieByUuid` | Method | Searches the scene for a `SceneEntity` matching a specific UUID. |
| `getEntitiesByTag` | Method | Filters and returns all `SceneEntity` instances possessing a specific tag. |
| `getEntities` | Method | Filters and returns all entities matching a provided constructor type. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The scene manages state transitions through its `update` method, which conditionally executes entity updates based on `isRunning` and `inEditMode`. It handles resource lifecycle management by tracking `ResourceHandle`s via `holdResource` and releasing them upon `destroy`. Serialization (`toJsonObject`) involves complex traversal to map textures and meshes into transferable JSON structures, while deserialization (`fromJson`) reconstructs these complex objects using `ObjectInstanciator`.
- **Side Effects:** Mutates the internal state (`_objects`, `behaviours`, `ellapsedTime`). Interacts with external systems by calling `Camera.mainCamera.update()` and executing rendering logic via `_renderPipeline.draw()`. It manages resource lifetimes via `ResourceHandle.release()`.
- **Error Handling:** The `update` method includes a guard clause (`if (this.destroyed) return;`) to prevent operations on a destroyed scene. Serialization includes a `console.debug` fallback if a renderer lacks a mesh.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [ResourceHandle](/src/core/resources/resource-cache.md), [RendererBehaviour](/src/behaviours/renderer/renderer-behaviour.md), [Color](/src/core/color.md), [Colors](/src/core/colors.md), [ObjectInstanciator](/src/core/object-instanciator.md), [SceneFog](/src/core/scene-fog.md), [RenderPipeline](/src/core/render.md), [RenderQuality](/src/core/render/engine-quality.md), [TerrainQuality](/src/core/render/engine-quality.md), [EntityType](/src/enums/entity-type.enum.md), [JsonSerializedData](/src/interfaces/json-serialized-data.md), [SceneEntityBehaviour](/src/interfaces/scene-behaviour.md), [CubemapTexture](/src/textures/cubemap-texture.md), [Texture](/src/textures/texture.md), [Camera](/src/entities/scene/camera.ts), [SceneEntity](/src/entities/scene/entity.md), [Light](/src/entities/scene/lights/light.md).