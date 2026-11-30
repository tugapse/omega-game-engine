## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Shadows** | [src/core/render/shadows.ts](/src/core/render/shadows.ts) |

This component is responsible for planning the rendering of shadow maps across multiple light sources for a single frame. It determines which lights will cast shadows, calculates the necessary view matrices and atlas coordinates for each light's depth pass, and organizes this information into a structured `ShadowPlan`. It operates entirely on data structures and matrices, deferring the actual rendering to a separate `ShadowAtlasPass`.

Architecturally, this module acts as a critical preparation service within the rendering pipeline. It consumes a list of active lights and camera position (`eye`) to generate the `ShadowPlan`, which is then passed to the GPU via a `ShadowsBlock` structure, allowing the main rendering shaders to sample the prepared shadow maps. It interfaces with light definitions found in [../../entities/lights/directional-light.ts](/src/core/entities/lights/directional-light.ts), [../../entities/lights/light.ts](/src/core/entities/lights/light.ts), [../../entities/lights/point-light.ts](/src/core/entities/lights/point-light.ts), and [../../entities/lights/spot-light.ts](/src/core/entities/lights/spot-light.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SHADOW_ATLAS_SIZE` | Constant | The fixed size (in pixels) of the shadow atlas texture. |
| `SHADOW_BUDGET` | Constant | Defines the default maximum number of shadowed lights per type (directional, spot, point). |
| `MAX_SHADOW_SLOTS` | Constant | The total maximum number of shadow slots available across all light types. |
| `MAX_SHADOW_VIEWS` | Constant | The total maximum number of individual shadow map views that can be stored. |
| `POINT_FACE_FOV_DEGREES` | Constant | The field of view margin used for point light faces to ensure PCF sampling has edge margin. |
| `AtlasRect` | Interface | Defines a rectangle within the atlas, specifying its x, y origin, and size. |
| `ATLAS_TILES` | Constant | A fixed layout defining the initial pixel coordinates and sizes for directional, spot, and point light tiles. |
| `ShadowView` | Interface | Represents a single depth view, containing the light, its projection matrix, and its position/size within the atlas. |
| `ShadowSlot` | Interface | Represents a single light's shadow configuration, including its first view index, total view count, and texel size. |
| `ShadowPlan` | Interface | The complete output structure containing all slots, views, and the mapping from light to slot index. |
| `ShadowPlanOptions` | Interface | Configuration options for `planShadows`, allowing overrides for atlas size or light budgets. |
| `planShadows` | Function | Calculates the `ShadowPlan` by filtering lights based on budget and distance, and laying out their views in the atlas. |
| `directionalMatrix` | Function | Generates the orthographic projection matrix for a directional light, incorporating camera-snapping logic. |
| `directionalDepthRange` | Function | Calculates the far plane distance for a directional light's shadow map based on its distance from the camera. |
| `spotFov` | Function | Calculates the effective field of view (in radians) for a spot light's shadow view, including a margin. |
| `spotMatrix` | Function | Generates the combined projection and view matrix for a spot light based on its position and direction. |
| `CUBE_FACES` | Constant | An array defining the six faces of a cube, specifying direction and up vectors for point light rendering. |
| `cubeFaceFor` | Function | Determines which of the six cube faces a given normalized vector corresponds to. |
| `pointMatrices` | Function | Generates the six perspective matrices required for a point light, one for each cube face. |
| `SHADOWS_LAYOUT` | Constant | Defines the `std140` layout offsets for the `ShadowsBlock` Uniform Buffer Object. |
| `ShadowFilter` | Enum | Defines the filtering quality for Percentage Closer Filtering (PCF) used in the lit shader. |
| `packShadows` | Function | Serializes the calculated `ShadowPlan` data into a `Float32Array` conforming to the `std140` layout of the `ShadowsBlock`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `planShadows` function iterates through lights, selects the nearest ones up to the defined budget, and calls specialized matrix generation functions (`directionalMatrix`, `spotMatrix`, `pointMatrices`) for each light type. It uses `scaledTile` to adjust tile coordinates based on the requested `atlasSize`. The `packShadows` function then maps the structured `ShadowPlan` data (matrices, rects, texel sizes) into a flat `Float32Array` according to the rigid `SHADOWS_LAYOUT` structure required by the shader.
- **Side Effects:** None. The component is purely computational, generating data structures and arrays based on input parameters.
- **Error Handling:** The `planShadows` function uses `Math.min` and `Math.max` to clamp budget requests (`options.budget`) against the hardcoded `SHADOW_BUDGET`, ensuring no out-of-bounds access occurs when selecting lights.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (mat4, vec3)
- **Internal:** [../../enums/entity-type.enum.ts](/src/core/enums/entity-type.enum.ts)
- **Internal:** [../../entities/lights/directional-light.ts](/src/core/entities/lights/directional-light.ts)
- **Internal:** [../../entities/lights/light.ts](/src/core/entities/lights/light.ts)
- **Internal:** [../../entities/lights/point-light.ts](/src/core/entities/lights/point-light.ts)
- **Internal:** [../../entities/lights/spot-light.ts](/src/core/entities/lights/spot-light.ts)