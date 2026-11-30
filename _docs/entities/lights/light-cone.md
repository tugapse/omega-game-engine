## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| LightConeAngles | [entities/lights/light-cone.ts](/entities/lights/light-cone.ts) |

This component defines the structure and behavior for managing the angular properties of a spotlight's light cone. It encapsulates the inner and outer cone angles, which are fundamental parameters determining the beam spread of a light source. The class implements serialization logic to ensure these angular properties can be reliably converted to and from a standardized JSON format.

This class serves as a core data model within the application's entity system, specifically relating to lighting components. It inherits from [JsonSerializable](/core/json-serializable.md) and is designed to be used wherever light source parameters need to be persisted or transmitted across system boundaries, such as in a configuration or state management layer.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| LightConeAngles | Class | Defines the cone angles (inner and outer) for a spotlight, providing methods for JSON serialization and deserialization. |
| toJsonObject() | Method | Converts the instance's state into a `JsonSerializedData` object. |
| fromJson() | Method | Populates the instance's state from a provided `JsonSerializedData` object. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class initializes with default inner (20.0) and outer (30.0) cone angles. It overrides serialization methods to delegate the actual data conversion to `serializeAutomatically()` and `deserializeAutomatically()`, ensuring adherence to the base class's serialization contract.
- **Side Effects:** None.
- **Error Handling:** None explicitly implemented beyond the base class's handling during `fromJson`.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [JsonSerializable](/core/json-serializable.md), [JsonSerializedData](/interfaces/json-serialized-data.md)