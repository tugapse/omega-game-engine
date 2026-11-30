## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **SceneFog** | [src/core/scene-fog.ts](/src/core/scene-fog.ts) |

This component defines the `SceneFog` class, which encapsulates all parameters necessary to simulate atmospheric fog within a rendering scene. It manages various aspects of the fog effect, including its type (linear, exponential, etc.), density, distance falloff, and color, allowing for customizable visual atmospheric effects.

Architecturally, `SceneFog` serves as a core data model within the engine's rendering pipeline. By extending `JsonSerializable`, it ensures that the fog configuration can be reliably persisted to and loaded from external data structures, such as configuration files, alongside other scene elements like [JsonSerializedData](/src/interfaces.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `FogType` | Enum | Defines the mathematical models available for fog calculation: LINEAR, EXPONENTIAL, and EXPONEMTIAL_SQUARED. |
| `SceneFog` | Class | Represents the fog configuration object. Provides methods to serialize (`toJsonObject`) and deserialize (`fromJson`) its state. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class manages state via properties like `density`, `distance`, and `heightFalloff`. The `toJsonObject` method delegates serialization to the base class's automatic serialization, while `fromJson` handles deserialization by calling the base class methods and then applying automatic deserialization.
- **Side Effects:** None. The class is purely a data container and serialization wrapper.
- **Error Handling:** None explicitly defined; relies on the base `JsonSerializable` implementation for deserialization error handling.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [JsonSerializedData](/src/interfaces.md), [Color](/src/core/color.md), [Colors](/src/core/colors.md), [JsonSerializable](/src/core/json-serializable.md).