## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| ShadowAtlasPass | /core/render/pass/shadow-atlas-pass.ts |

This component is responsible for rendering the depth information of all relevant shadow casters into a single, large texture atlas. It manages the process of generating multiple shadow views—one for each light source or shadow projection—and caching these views to avoid redundant rendering if the scene geometry or light parameters have not changed. The primary goal is to create a highly optimized depth map resource that can be sampled by the main lit rendering passes.

The `ShadowAtlasPass` acts as a specialized rendering service within the engine's rendering pipeline. It consumes a `ShadowPlan` and a list of `SceneEntity` objects to determine which views need updating. It interfaces heavily with the rendering context (`WebGL2RenderingContext`) to manage framebuffers, viewport settings, and uniform buffer uploads, ultimately providing the depth data via the `atlasTexture` for use by other rendering stages like the lit shader.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SHADOWS_BINDING_POINT` | Constant | Uniform block binding point for `ShadowsBlock`. |
| `SHADOW_ATLAS_UNIT` | Constant | Texture unit index used for sampling the shadow atlas in the lit shader. |
| `JOINT_TEXTURE_UNIT` | Constant | Texture unit index reserved for skinned mesh joint matrices. |
| `CasterState` | Interface | Defines the cached state of a shadow caster, including its transformation matrix, version, and bounds. |
| `CachedView` | Interface | Holds the necessary data for a single cached shadow view, including the light and its projection matrix. |
| `ShadowStats` | Interface | Structure used for profiling, tracking the number of shadow views processed, redrawn, and draw calls made per frame. |
| `CasterProgram` | Interface | Describes a compiled shader program used for casting shadows, along with its uniform and attribute locations. |
| `ShadowAtlasPass` | Class | Manages the entire shadow atlas rendering process, including caching, view generation, and depth rendering. |
| `ShadowAtlasPass.casterProgram` | Static Method | Factory method to compile and configure the necessary shadow caster shader programs (plain, skinned, instanced). |
| `ShadowAtlasPass.disableSkinAttributes` | Static Method | Utility to disable vertex attributes related to skinning after a skinned pass. |
| `ShadowAtlasPass.link` | Static Method | Internal utility to compile and link WebGL shaders from source strings. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `ShadowAtlasPass` maintains a cache (`this.cache`) of previously rendered shadow views. In the `render` method, it first checks if any view is "dirty" by comparing the light, matrix, and checking if any caster's bounds have changed relative to the view's frustum. If dirty, it iterates over the required views, sets the correct viewport/scissor for each view, clears the depth buffer, and draws all relevant casters using the appropriate shader program (plain, skinned, or instanced). After rendering, it uploads the view data into a Uniform Buffer Object (`this.ubo`).
- **Side Effects:** The component heavily mutates external state by interacting directly with the `WebGL2RenderingContext` (`this.gl`). It creates and disposes of `RenderTarget`s, programs, and buffers. It also mutates the internal `this.casters` map to track entity states across frames.
- **Error Handling:** The static `link` method explicitly throws an `Error` if shader compilation or program linking fails, reporting the specific WebGL info log.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:**
    - [../instancing](/core/render/pass/instancing.md)
    - [../../../behaviours](/core/behaviours.md)
    - [../../../entities](/core/entities.md)
    - [../../../enums](/core/enums.md)
    - [../../../shaders/embedded-shaders](/core/shaders/embedded-shaders.md)
    - [../../../shaders/shader](/core/shaders/shader.md)
    - [../../../shaders/shader-sources](/core/shaders/shader-sources.md)
    - [../render-target](/core/render-target.md)
    - [../shadows](/core/shadows.md)
    - [../culling](/core/culling.md)
    - [../../../entities/lights/light](/core/entities/lights/light.md)