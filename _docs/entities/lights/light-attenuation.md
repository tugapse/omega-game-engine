## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **LightAttenuation** | [src/entities/lights/light-attenuation.ts](/src/entities/lights/light-attenuation.ts) |

This component defines the `LightAttenuation` class, which encapsulates the mathematical parameters governing how light intensity decreases as the distance from a light source increases. It provides a structured way to model this falloff using constant, linear, and quadratic coefficients.

This class serves as a core data model within the application's entity system. It extends [JsonSerializable](/core/json-serializable.md) to ensure that instances of `LightAttenuation` can be reliably serialized to and deserialized from JSON data structures, fitting into the broader data persistence layer alongside other entities.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `LightAttenuation` | Class | Defines light attenuation properties, managing serialization and deserialization. |
| `toJsonObject()` | Method | Serializes the current instance state into a `JsonSerializedData` object. |
| `fromJson(jsonObject: JsonSerializedData)` | Method | Deserializes the instance state from a provided `JsonSerializedData` object. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class initializes with default values for `constant` (0.2), `linear` (0.01), and `quadratic` (0.001). The `toJsonObject` method delegates serialization to `serializeAutomatically()`, while `fromJson` first calls the parent's `fromJson` and then uses `deserializeAutomatically()` to populate its internal fields from the input JSON.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [JsonSerializable](/core/json-serializable.md), [JsonSerializedData](/interfaces/json-serialized-data.md)