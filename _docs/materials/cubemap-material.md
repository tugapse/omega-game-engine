## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **CubemapMaterial** | [src/materials/cubemap-material.ts](/src/materials/cubemap-material.ts) |

This component defines the `CubemapMaterial`, which specializes a base material by incorporating a cube map texture. Its primary responsibility is to manage and utilize this cube map texture, typically for rendering environments like skyboxes or reflections within a scene. It extends `ColorMaterial` to inherit base material properties while adding specialized texture handling.

Architecturally, `CubemapMaterial` functions as a rendering material definition within the engine's resource and rendering pipeline. It interacts with the [Resources](/core/resources/resources.md) system to load the necessary cube map data during deserialization and provides serialization hooks to persist its state, including the texture reference, to a JSON format.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CubemapMaterial` | Class | Represents a material using a cube map texture. Extends `ColorMaterial`. |
| `mainTex` | Property | The cube map texture instance associated with this material. |
| `fromJson(jsonObject: JsonSerializedData): Promise<void>` | Method | Deserializes the material's state from a JSON object, specifically loading the cube map texture if URI data is present. |
| `toJsonObject(): JsonSerializedData` | Method | Serializes the material's current state into a JSON object, including the cube map texture's serialized data. |
| `instanciate(): CubemapMaterial` | Static Method | Creates and returns a new instance of `CubemapMaterial`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `fromJson` method checks for `mainTex` URI data in the input JSON. If found, it calls `Resources.for().getCubemap()` using the provided six URI keys (right, left, up, bottom, front, back) to construct and assign the `CubemapTexture`. The `toJsonObject` method recursively serializes the base material state and the `mainTex` object.
- **Side Effects:** The `fromJson` method performs asynchronous resource loading via `Resources.for().getCubemap()`, which implies interaction with the engine's resource management system (potentially network or filesystem I/O).
- **Error Handling:** The `fromJson` method relies on the structure of `jsonObject["mainTex"]?.uris` existing before attempting to access array indices, providing a basic check against missing texture data.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [Resources](/core/resources/resources.md), [JsonSerializedData](/interfaces/json-serialized-data.md), [CubemapTexture](/textures/cubemap-texture.md), [ColorMaterial](./color-material.md)