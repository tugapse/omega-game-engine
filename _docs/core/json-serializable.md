## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **JsonSerializable** | [src/core/json-serializable.ts](/src/core/json-serializable.ts) |

This component provides an abstract base class, `JsonSerializable`, designed to enforce a standardized mechanism for converting complex application objects into a JSON-compatible data structure and back again. Its primary responsibility is to manage the metadata (like `className` and `uuid`) and recursively traverse object properties to ensure deep serialization and deserialization integrity.

This class acts as a foundational data contract within the application's data model layer. By inheriting from `JsonSerializable`, concrete classes gain automatic serialization/deserialization capabilities, allowing them to be persisted or transmitted while maintaining type information, often interacting with interfaces like [JsonSerializedData](/src/interfaces/json-serialized-data.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `JsonSerializable` | Class | Abstract base class providing serialization and deserialization hooks. |
| `toJsonObject()` | Method | Serializes the object instance into a `JsonSerializedData` structure. |
| `fromJson(jsonObject: JsonSerializedData)` | Method | Deserializes the object instance from a provided `JsonSerializedData` structure, primarily setting basic metadata. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The serialization process (`serializeAutomatically` and `loopAndSaveProperties`) recursively traverses object properties. It handles primitives directly, calls `toJsonObject()` on objects implementing it, and recursively processes plain objects. Deserialization (`populateProperties`) iterates over the source JSON, assigning primitives directly or invoking a specific `fromJson` method on target properties if available.
- **Side Effects:** The constructor calls `uuidV4()` from the `uuid` package, which generates a unique identifier, thus mutating internal state.
- **Error Handling:** The constructor explicitly throws an `Error` if `className` is not provided.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `uuid`
- **Internal:** [JsonSerializedData](/src/interfaces/json-serialized-data.md)