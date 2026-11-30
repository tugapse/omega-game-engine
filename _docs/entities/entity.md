## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **SceneEntity** | [src/entities/entity.ts](/src/entities/entity.ts) |

This component defines `SceneEntity`, the fundamental base class for all objects existing within the engine's scene graph. Its primary responsibility is to encapsulate an entity's core properties—such as its name, unique identifier, and spatial representation via a `Transform`—and to manage a collection of attached behaviors that dictate its runtime logic. It serves as the central container for entity state and behavior execution.

Architecturally, `SceneEntity` acts as a core data model element within the engine's scene management system. It inherits from [JsonSerializable](/src/core/json-serializable.md), ensuring it can be persisted and loaded. It integrates with [EntityBehaviour](/src/behaviours/entity-behaviour.md) to delegate specific functionalities (like movement or rendering) and relies on the [Transform](/src/core/transform.md) for positional data within the scene context.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `SceneEntity` | Class | The base class for all entities, managing state, transform, and behaviors. |
| `SceneEntity.instanciate` | Static Method | Creates a new `SceneEntity` instance, optionally providing a `Transform`. |
| `SceneEntity.className` | Static Property | Returns the string identifier for the class name ('SceneEntity'). |
| `SceneEntity.type` | Getter | Returns the string name of the entity's class. |
| `SceneEntity.addBehaviour` | Method | Attaches a new `EntityBehaviour` to the entity and initializes it. |
| `SceneEntity.removeBehaviour` | Method | Removes a specific `EntityBehaviour` from the entity and destroys it. |
| `SceneEntity.getBehaviours` | Method | Filters and returns an array of behaviors matching a specified constructor type. |
| `SceneEntity.getBehaviour` | Method | Finds and returns the first behavior matching a specified constructor type. |
| `SceneEntity.fromJson` | Method | Deserializes the entity's state from a `JsonSerializedData` object. |
| `SceneEntity.toJsonObject` | Method | Serializes the entity's current state into a `JsonSerializedData` object. |
| `SceneEntity.clone` | Method | Creates a deep copy of the current entity instance. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The entity manages its lifecycle through `initialize()`, which triggers initialization on all attached behaviors. The `update(ellapsed)` method iterates over active behaviors, calling their respective `update` methods, while also ensuring the entity's `Transform` updates its matrices. Serialization involves recursively mapping behaviors to their `toJsonObject` representation.
- **Side Effects:** The `toJsonObject` method calls `console.debug` when serializing behaviors.
- **Error Handling:** The `removeBehaviour` method safely handles removal by checking if the index is valid before splicing and calling `destroy()` on the removed behavior.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [EntityBehaviour](/src/behaviours/entity-behaviour.md), [JsonSerializable](/src/core/json-serializable.md), [Transform](/src/core/transform.md), [EntityType](/src/enums/entity-type.enum.md), [JsonSerializedData](/src/interfaces/json-serialized-data.md)