## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| LitMaterial | /materials/lit-material.ts |

This component defines the `LitMaterial` class, which represents a material capable of responding to lighting effects. Its primary responsibility is to manage properties such as specular strength, surface roughness, and normal mapping intensity, allowing it to render complex, physically plausible surface interactions. It extends `UnlitMaterial` to inherit base material functionality while adding lighting-specific parameters.

Architecturally, `LitMaterial` functions as a core data model within the rendering pipeline. It encapsulates the visual characteristics of a surface, interacting with resource management via [Resources](/core/resources/resources.md) to load texture maps (like normal or specular maps). It provides serialization methods to persist its state, allowing it to be loaded and reconstructed later via [JsonSerializedData](/interfaces/json-serialized-data.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `LitMaterial` | Class | Represents a material that responds to lighting, including properties for specular highlights and normal mapping. |
| `specularStrength` | number | The strength of specular highlights. |
| `roughness` | number | The roughness of the material's surface, affecting the size of specular highlights. |
| `normalMapStrength` | number | The intensity of the normal map effect. |
| `normalTex` | Texture | The normal map texture object. |
| `specularTex` | Texture | The specular map texture object. |
| `roughnessTex` | Texture | The roughness map texture object. |
| `aoTex` | Texture | The ambient occlusion map texture object. |
| `emissiveTex` | Texture | The emissive map texture object. |
| `toJsonObject()` | Method | Serializes the material's state to a JSON object. |
| `fromJson(jsonObject)` | Method | Deserializes the material's state from a JSON object. |
| `instanciate()` | Static Method | Creates a new instance of LitMaterial. |
| `destroy()` | Method | Cleans up associated resources, specifically the normal texture. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class overrides serialization and deserialization methods. `toJsonObject` merges base serialization with material-specific properties. `fromJson` asynchronously loads textures from resource management based on URL references found in the JSON object before setting scalar properties.
- **Side Effects:** The code interacts with external state by calling `Resources.for().getTexture()` during deserialization, which implies resource loading (potentially network/filesystem I/O). It also calls `this.normalTex.destroy()` in the `destroy` method, mutating external resource state.
- **Error Handling:** The `fromJson` method checks for the existence of `jsonObject["normalTex"]?.url` before attempting to load and deserialize the texture, providing a basic check against missing texture data.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [Resources](/core/resources/resources.md), [JsonSerializedData](/interfaces/json-serialized-data.md), [Texture](/textures/texture.md), [UnlitMaterial](/materials/unlit-material.md)