## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **FrameData** | [core/render/frame-data.ts](/core/render/frame-data.ts) |

This component defines the `FrameData` interface and the `buildFrameData` function, which are responsible for aggregating all necessary rendering information for a single frame. Its primary responsibility is to process the entire scene graph, perform visibility culling against the camera's frustum, and organize entities into specific lists (opaque, transparent, skybox, shadow casters) according to rendering requirements.

This data structure serves as the central input package for the rendering pipeline. It acts as a data model that decouples the scene traversal and culling logic from the actual rendering passes. It relies heavily on data from [Camera](/entities/camera.md), [Scene](/entities/scene.md), and [Light](/entities/lights/light.md) to construct the final, optimized frame state.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `FrameData` | Interface | Defines the structure holding all necessary data for a single frame, including camera, sorted entity lists, lights, and time. |
| `buildFrameData` | Function | Takes a Scene, Camera, and time, and returns a fully populated `FrameData` object after performing frustum culling and sorting entities. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `buildFrameData` function calculates the view-projection matrix and derives the frustum planes from it. It filters scene objects based on activity and visibility. Entities are then grouped by their `RenderLayer`. Opaque entities are sorted by increasing distance (nearest first), while transparent entities are sorted by decreasing distance (farthest first) to ensure correct blending order.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [RendererBehaviour](/core/render/behaviours.md), [Camera](/entities/camera.md), [Scene](/entities/scene.md), [SceneEntity](/entities/scene_entity.md), [Light](/entities/lights/light.md), [RenderLayer](/enums/render_layer.md), [culling/culling.md]