## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-textures** | [src/terrain/terrain-textures.ts](/src/terrain/terrain-textures.ts) |

This component is responsible for procedurally generating the visual and physical properties of various ground surfaces for terrain rendering. It defines a set of predefined "recipes" for different ground types—such as grass, dirt, rock, and snow—which dictate how height, color, roughness, and bumpiness are calculated based on noise functions.

It serves as a core data generation service within the terrain system. It consumes noise functions from [./terrain-noise](/src/terrain/terrain-noise.ts) to synthesize the necessary texture data structures, specifically `GroundTexture`, which encapsulates the albedo (color/height) and normal maps required by the rendering pipeline.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `GroundKind` | Type | Union type defining valid ground surface identifiers: 'grass', 'dirt', 'rock', 'snow', 'sand', 'gravel'. |
| `GROUND_KINDS` | Array | A constant array listing all possible `GroundKind` values. |
| `GroundTexture` | Interface | Defines the structure for a generated texture, containing its `size`, `albedo` (RGBA color/height), and `normal` (RGBA tangent-space normal/roughness). |
| `groundTexture` | Function | Generates a `GroundTexture` object for a specified `kind`, using a given `size` and `seed`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `groundTexture` function iterates over a grid defined by `size`. For each texel, it applies the specific `Recipe` associated with the `kind`. The recipe functions use a noise function (`f`) to calculate height, color, and roughness. Normal map vectors are derived by calculating the finite difference (gradient) of the height field across neighboring texels, scaled by a factor derived from the `bump` property.
- **Side Effects:** None. The function is purely computational, generating and returning data structures.
- **Error Handling:** The code relies on the input `kind` existing within `RECIPES`. If an invalid `GroundKind` were passed, accessing `RECIPES[kind]` would result in `undefined`, leading to a runtime error during property access.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Math` object (built-in).
- **Internal:** [./terrain-noise](/src/terrain/terrain-noise.ts)