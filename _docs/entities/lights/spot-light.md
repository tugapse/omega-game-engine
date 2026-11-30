## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **SpotLight** | [src/entities/lights/spot-light.ts](/src/entities/lights/spot-light.ts) |

This component defines the `SpotLight` class, which models a light source that emits light within a defined conical shape. It extends the base `Light` class, inheriting core lighting properties while adding specialized attributes necessary for cone-shaped illumination, such as `coneAngles` and `attenuation`.

This class serves as a concrete implementation within the application's entity data model. It manages the light's physical properties, including its direction derived from its `transform`, and provides serialization methods (`toJsonObject`, `fromJson`) to persist its state within the application's data structures, interacting with core types like [Color](/core/color.md) and [Transform](/core/transform.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SpotLight` | Class | Represents a spot light source. Inherits from `Light`. |
| `SpotLight.entityType` | Property | The specific type identifier for this entity, set to `EntityType.LIGHT_SPOT`. |
| `SpotLight.coneAngles` | Property | Defines the angular spread of the light cone, an instance of `LightConeAngles`. |
| `SpotLight.attenuation` | Property | Contains the properties governing how light intensity diminishes over distance, an instance of `LightAttenuation`. |
| `SpotLight.range` | Property | The maximum distance the light reaches in world units. |
| `SpotLight.toLightDirection` | Getter | Returns the normalized direction vector of the light, derived from the entity's transform. |
| `SpotLight.constructor` | Method | Creates a new `SpotLight` instance, setting default color properties. |
| `SpotLight.toJsonObject` | Method | Serializes the current state of the `SpotLight` instance into a `JsonSerializedData` object. |
| `SpotLight.fromJson` | Method | Deserializes the `SpotLight` instance from a provided `JsonSerializedData` object. |
| `SpotLight.instanciate` | Static Method | Factory method to create a new `SpotLight` instance, optionally accepting a name and transform. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class initializes with default values for color (simulating LED/Halogen light) and sets its `entityType` to `LIGHT_SPOT`. It overrides serialization methods to ensure that all specific properties (`coneAngles`, `attenuation`) are correctly captured when converting to and from `JsonSerializedData`. The `toLightDirection` getter accesses the `transform.forward` vector to determine the light's orientation.
- **Side Effects:** None. The class operates purely on its internal state and provided inputs.
- **Error Handling:** None explicitly documented; standard inheritance mechanisms handle base class errors.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [Color](/core/color.md), [Transform](/core/transform.md), [EntityType](/enums/entity-type.md), [JsonSerializedData](/interfaces/json-serialized-data.md), [Light](/entities/lights/light.md), [LightAttenuation](/entities/lights/light-attenuation.md), [LightConeAngles](/entities/lights/light-cone.md)