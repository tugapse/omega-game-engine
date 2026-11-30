## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **SkyboxPrimitive** | [primitives/skybox-primitive.ts](/primitives/skybox-primitive.ts) |

This component provides a specialized implementation of a cube primitive designed specifically for rendering skyboxes. It inherits from the base `CubePrimitive` but is intended for use cases where specific rendering states, such as culling the interior faces, are required for a skybox representation.

Architecturally, `SkyboxPrimitive` functions as a specialized geometric primitive within the rendering pipeline. It extends the core geometry definition provided by [CubePrimitive](/primitives/cube-primitive.md), allowing the application to utilize a dedicated, context-aware representation for environment mapping or skybox geometry.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SkyboxPrimitive` | Class | Represents a cube primitive specifically used for a skybox. |
| `SkyboxPrimitive.instanciate()` | Static Method | Creates a new `SkyboxPrimitive` instance, optionally accepting initial vertex, normal, UV, and index data. |
| `SkyboxPrimitive` | Constructor | Creates an instance of `SkyboxPrimitive`, defaulting the cube size to 2.0. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class extends `CubePrimitive` and overrides the static `instanciate` method to return a new instance of `SkyboxPrimitive`. The constructor accepts an optional `size` parameter, which is passed up to the parent `CubePrimitive` constructor.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [CubePrimitive](/primitives/cube-primitive.md)