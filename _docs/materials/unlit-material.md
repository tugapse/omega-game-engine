## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| UnlitMaterial | [src/materials/unlit-material.ts](/src/materials/unlit-material.ts) |

This component defines `UnlitMaterial`, a specialized material class designed for rendering objects without lighting calculations. Its primary responsibility is to manage the visual appearance of geometry using a base color and an optional main texture, while providing mechanisms for serialization and deserialization of its state.

This class inherits from [ColorMaterial](/src/materials/color-material.md) and functions as a concrete implementation within the rendering pipeline's material system. It integrates texture management via the [Resources](/src/core/resources/resources.md) system and handles the persistence of its texture and UV transformation data when interacting with data structures like [JsonSerializedData](/src/interfaces/json-serialized-data.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| UnlitMaterial | Class | Represents a simple, unlit material that uses a color and a main texture. Augments [ColorMaterial](/src/materials/color-material.md). |
| uvScale | Property | The UV scaling factor for the main texture, represented by a [Vector2](/src/core.md). |
| uvOffset | Property | The UV offset for the main texture, represented by a [Vector2](/src/core.md). |
| mainTex | Property | The main texture object used by the material, of type [Texture](/src/textures/texture.md). |
| toJsonObject() | Method | Serializes the material's state into a [JsonSerializedData](/src/interfaces/json-serialized-data.md) object. |
| fromJson(jsonObject) | Method | Deserializes the material's state from a provided [JsonSerializedData](/src/interfaces/json-serialized-data.md) object. |
| instanciate() | Static Method | Creates and returns a new instance of [UnlitMaterial](/src/materials/unlit-material.ts). |
| destroy() | Method | Releases resources held by the material, specifically destroying the associated [Texture](/src/textures/texture.md). |

## 3. Implementation Details & Side Effects
- **Core Logic:** The material manages its state through properties like `uvScale` and `uvOffset`. Serialization (`toJsonObject`) recursively captures the state, including the texture's serialized data. Deserialization (`fromJson`) asynchronously fetches the required texture from the [Resources](/src/core/resources/resources.md) system based on a URL found in the JSON object and then updates the UV properties.
- **Side Effects:** The `fromJson` method performs asynchronous resource loading via `Resources.for().getTexture()`, which constitutes an external interaction (resource fetching). The `destroy` method mutates the state by calling `this.mainTex.destroy()`.
- **Error Handling:** The `fromJson` method checks for the existence of `jsonObject["mainTex"]?.url` before attempting to fetch the texture, providing a fallback if the texture URL is missing.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [Resources](/src/core/resources/resources.md), [Vector2](/src/core.md), [JsonSerializedData](/src/interfaces/json-serialized-data.md), [Texture](/src/textures/texture.md), [ColorMaterial](/src/materials/color-material.md)