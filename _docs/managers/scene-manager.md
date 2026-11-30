## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **SceneManager** | [src/managers/scene-manager.ts](/src/managers/scene-manager.ts) |

The `SceneManager` class is a static utility responsible for the entire lifecycle management of scenes within the application. Its primary responsibility is to handle the loading of scene data from serialized JSON structures, instantiating all necessary components—such as entities, meshes, and textures—and correctly wiring them together into a functional `Scene` object.

This component acts as a high-level service layer within the application architecture. It orchestrates interactions between several core systems: it utilizes [ResourceManager](/src/core/resources/resource-manager.md) for asset acquisition, relies on [ObjectInstanciator](/src/core/object-instanciator.md) to create concrete instances from data, and manages the structural integrity of the scene by coordinating the creation of [SceneEntity](/src/entities/entity.md) and [Scene](/src/entities/scene.md) instances.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SceneManager.loadScene` | Method | Loads a scene from a JSON data object, optionally loading into an existing scene instance. Returns the resulting [Scene](/src/entities/scene.md). |
| `SceneManager.creatSceneSnapshot` | Method | Creates a snapshot of the current state of a given [Scene](/src/entities/scene.md) into a serializable JSON format. |

## 3. Implementation Details & Side Effects
- **Core Logic:** Scene loading involves several sequential steps: initializing the `Scene`, instantiating all required `MeshData` objects from mesh maps, asynchronously loading and acquiring textures (including cubemaps) via the [Resources](/src/core/resources/resources.md) system, instantiating all [SceneEntity](/src/entities/entity.md) objects and their associated [EntityBehaviour](/src/behaviours.md), and finally linking parent-child relationships between transforms before finalizing the scene state.
- **Side Effects:** Interacts with the WebGL2 rendering context (`gl`) to acquire GPU resources (textures/cubemaps) and mutates the state of the provided `Scene` instance by adding resources and entities.
- **Error Handling:** The `loadScene` method handles optional scene initialization. The `instaciateSceneObjects` method relies on `ObjectInstanciator.instanciateObjectFromJsonData` which returns `null` if instantiation fails, allowing the process to continue.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [EntityBehaviour](/src/behaviours.md), [JsonSerializable](/src/core.md), [ResourceManager](/src/core/resources/resource-manager.md), [Resources](/src/core/resources/resources.md), [MeshData](/src/core/mesh.md), [ObjectInstanciator](/src/core/object-instanciator.md), [Transform](/src/core/transform.md), [JsonSerializedData](/src/interfaces/json-serialized-data.md), [CubemapTexture](/src/textures.md), [Texture](/src/textures.md), [SceneEntity](/src/entities/entity.md), [Scene](/src/entities/scene.md)