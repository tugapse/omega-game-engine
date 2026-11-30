## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Camera** | [src/entities/camera.ts](/src/entities/camera.ts) |

This component defines the `Camera` class, which is responsible for managing the view and projection matrices necessary for rendering a 3D scene. It encapsulates the mathematical parameters—such as field of view, aspect ratio, and clipping planes—that dictate how the 3D world is projected onto a 2D viewport. It also provides utility methods to convert between world space, clip space, and screen space coordinates.

The `Camera` acts as a core entity within the scene graph, inheriting from [SceneEntity](/src/entities/entity.md). It integrates with the rendering pipeline by providing its calculated `projectionMatrix` and `viewMatrix`. It supports serialization/deserialization via [JsonSerializedData](/src/interfaces/json-serialized-data.md) and maintains a static reference to a `mainCamera` instance for global scene access.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CameraType` | Enum | Defines the projection type: `PERSPECTIVE` or `ORTHOGRAPHIC`. |
| `Camera.mainCamera` | Getter | Provides static, read-only access to the primary camera instance in the scene. |
| `Camera.setMainCamera(camera: Camera)` | Method | Sets the static reference for the main camera instance. |
| `Camera.cameraType` | Property | The projection type used by the camera. |
| `Camera.orthoSize` | Property | Half the vertical size for orthographic projection. |
| `Camera.fieldOfView` | Property | The camera's field of view in degrees. |
| `Camera.nearPlane` | Property | The distance to the near clipping plane. |
| `Camera.farPlane` | Property | The distance to the far clipping plane. |
| `Camera.aspectRatio` | Property | The aspect ratio of the viewport. |
| `Camera.targetTexture` | Property | Name of the render texture the camera draws into. |
| `Camera.targetWidth` | Property | Width in pixels of the target texture. |
| `Camera.targetHeight` | Property | Height in pixels of the target texture. |
| `Camera.projectionMatrix` | Getter | Returns the calculated projection matrix (`mat4`). |
| `Camera.viewMatrix` | Getter | Returns the calculated view matrix (`mat4`). |
| `Camera.worldToScreenPosition(...)` | Method | Converts a 3D world position to a 2D screen coordinate using the camera's matrices. |
| `Camera.screenToWorldRay(...)` | Method | Unprojects a 2D screen coordinate into a 3D ray (origin and direction) for picking. |
| `Camera.screenToWorldPosition(...)` | Method | Unprojects a 2D screen coordinate to a specific 3D world position at a given distance. |
| `Camera.worldToClipPosition(...)` | Method | Converts a 3D world position to a 4D clip-space position. |
| `Camera.toJsonObject()` | Method | Serializes the camera's current state into a [JsonSerializedData](/src/interfaces/json-serialized-data.md) object. |
| `Camera.fromJson(jsonObject: JsonSerializedData)` | Method | Deserializes the camera's state from a [JsonSerializedData](/src/interfaces/json-serialized-data.md) object. |
| `Camera.instanciate(...)` | Static Method | Factory method to create a new `Camera` instance, optionally setting name and transform. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The camera manages two primary matrices: the projection matrix (determined by `CameraType`, `fieldOfView`, and aspect ratio) and the view matrix (determined by the camera's `transform`). The `updateProjectionMatrix` method uses `mat4.perspective` or `mat4.ortho` based on `cameraType`. The `updateViewMatrix` uses `mat4.lookAt` based on the camera's position and forward vector. Coordinate transformations (`worldToScreenPosition`, `screenToWorldRay`, etc.) rely on multiplying the projection and view matrices and performing perspective division.
- **Side Effects:** Mutates internal state (`_projectionMatrix`, `_viewMatrix`) upon initialization or explicit calls to `refreshMatrices`. The static `_mainCamera` property mutates global state.
- **Error Handling:** `worldToScreenPosition` and `screenToWorldRay` include checks for division by zero (`clipSpacePosition[3] === 0` or `nearPointWorld[3] === 0`) to prevent runtime errors during coordinate transformation.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `mat4`, `vec3`, `vec4`, `vec2`).
- **Internal:** [Transform](/src/core/transform.md), [EntityType](/src/enums/entity-type.enum.md), [JsonSerializedData](/src/interfaces/json-serialized-data.md), [SceneEntity](/src/entities/entity.md).