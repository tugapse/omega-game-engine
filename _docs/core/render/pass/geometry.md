## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| GeometryPass | [src/core/render/pass/geometry.ts](/src/core/render/pass/geometry.ts) |

This component, `GeometryPass`, is responsible for executing the primary rendering stage where the scene's geometry is drawn to the target buffer. It manages the drawing order by iterating over three distinct lists of entities provided in the rendering context: opaque geometry (drawn nearest first), skybox geometry, and transparent geometry (drawn farthest first).

It functions as a core rendering service within the application's graphics pipeline. It relies on the `RenderContext` to access frame data, utilizes `CameraUBO` to manage camera transformations, and implements the `IRenderPass` interface to integrate seamlessly into the overall rendering loop managed by the engine.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `GeometryPass` | Class | Implements `IRenderPass` to handle the geometry rendering pass. |
| `initialize()` | Method | Initializes the pass, currently a no-op. |
| `execute(scene: Scene, ctx?: RenderContext)` | Method | Executes the rendering logic by drawing opaque, skybox, and transparent entities from the context. |
| `cleanup()` | Method | Cleans up resources associated with the pass, currently a no-op. |
| `resize(width: number, height: number)` | Method | Handles viewport resizing, currently a no-op. |
| `setGl(gl: WebGL2RenderingContext)` | Method | Allows external setting of the underlying WebGL2 rendering context and reinitializes the UBO. |
| `toJsonObject()` | Method | Serializes the instance state into a `JsonSerializedData` object. |
| `fromJson(jsonObject: JsonSerializedData)` | Method | Deserializes the instance state from a `JsonSerializedData` object. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `execute` method first updates the `CameraUBO` with the current view and projection matrices from the `RenderContext`. It then sequentially iterates through the `frame.opaque`, `frame.skybox`, and `frame.transparent` lists, calling the `draw()` method on each entity in order.
- **Side Effects:** Mutates the state of the underlying WebGL2 context (`this.gl`) by performing drawing operations via entity calls.
- **Error Handling:** The `execute` method includes a guard clause (`if (!ctx) return;`) to prevent execution if the `RenderContext` is not provided.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [JsonSerializable](/src/core/render/pass/geometry.ts), [CameraUBO](/src/core/render/pass/geometry.ts), [Scene](/src/core/render/pass/geometry.ts), [JsonSerializedData](/src/core/render/pass/geometry.ts), [IRenderPass](/src/core/render/pass/geometry.ts), [RenderContext](/src/core/render/pass/geometry.ts)