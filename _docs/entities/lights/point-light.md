## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **PointLight** | [src/entities/lights/point-light.ts](/src/entities/lights/point-light.ts) |

This component defines the `PointLight` class, which models a light source that emits light uniformly in all directions from a specific point in the 3D world. It inherits from the base [Light](/src/entities/lights/light.md) and encapsulates the specific properties required for a point light, such as its fixed `entityType` and its light attenuation characteristics.

The `PointLight` serves as a concrete implementation within the engine's entity system, specifically managing light sources. It integrates with the core data serialization/deserialization framework by implementing `toJsonObject` and `fromJson`, allowing instances to be persisted and loaded correctly within the application's state management, alongside its dependency on [LightAttenuation](/src/entities/lights/light-attenuation.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `PointLight` | Class | Represents a point light source. |
| `PointLight.className` | Static Getter | Returns the string identifier 'PointLight'. |
| `PointLight.entityType` | Property | The type identifier for this entity, set to `EntityType.LIGHT_POINT`. |
| `PointLight.attenuation` | Property | The attenuation properties governing how light intensity diminishes over distance. |
| `PointLight.range` | Property | The maximum distance the light reaches in world units. |
| `PointLight(name: string)` | Constructor | Creates a new PointLight instance, initializing default color and attenuation. |
| `PointLight.toJsonObject()` | Method | Serializes the current state of the PointLight into a `JsonSerializedData` object. |
| `PointLight.fromJson(jsonObject: JsonSerializedData)` | Method | Deserializes the PointLight state from a provided `JsonSerializedData` object. |
| `PointLight.instanciate(name?: string, transform?: Transform)` | Static Method | Factory method to create a new PointLight instance, optionally setting a name and transform. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class initializes with a default incandescent color and a new `LightAttenuation` instance. It overrides serialization methods to ensure that the object's state is correctly captured and restored using internal automatic serialization/deserialization helpers.
- **Side Effects:** None. The class primarily manages internal state and data transformation.
- **Error Handling:** None explicitly documented; relies on base class handling for deserialization errors.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [Color](/src/core.ts), [Transform](/src/core.ts), [EntityType](/src/enums.ts), [JsonSerializedData](/src/interfaces.ts), [Light](/src/entities/lights/light.md), [LightAttenuation](/src/entities/lights/light-attenuation.md)