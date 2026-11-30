## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **EntityBehaviour** | [src/behaviours/entity-behaviour.ts](/src/behaviours/entity-behaviour.ts) |

This component defines the abstract base class for all behavioral scripts that can be attached to an entity within the scene. Its primary responsibility is to provide a standardized lifecycle management system—including initialization, per-frame updates, and destruction—for custom entity logic. It enforces a structure that allows behaviors to interact with the entity's core properties, such as its `Transform` component.

Architecturally, `EntityBehaviour` serves as a core component pattern within the engine's entity-component system. It inherits from [JsonSerializable](/core/json-serializable.md) to ensure its state can be persisted. It acts as a bridge between the entity's core state and the custom logic defined by its subclasses, allowing the engine to manage the execution flow of behavior scripts attached to a [SceneEntity](/entities/entity.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `EntityBehaviour` | Class | Base class for entity behaviors, implementing lifecycle and serialization. |
| `EntityBehaviour.instanciate(args?: any)` | Static Method | Factory method to create a new instance of the behaviour. |
| `active` | Property | Boolean indicating if the behaviour is currently active and should receive updates. |
| `renderLayer` | Property | Defines the rendering order of the entity, using the [RenderLayer](/enums.md) enum. |
| `parent` | Property | Reference to the parent [SceneEntity](/entities/entity.md) to which this behavior is attached. |
| `transform` | Getter | Provides read-only access to the parent entity's [Transform](/core/transform.md) component. |
| `initialize(): boolean` | Method | Called once upon attachment to set up the behavior; returns true on success. |
| `update(elapsed: number): void` | Method | Called every frame for active behaviors, accepting time elapsed in seconds. |
| `updateEditor(elapsed: number): void` | Method | Called every frame specifically when the engine is running in editor mode. |
| `draw(): void` | Method | Hook for drawing visual representations of the behavior, typically for debugging. |
| `destroy(): void` | Method | Cleanup method called just before the behavior is removed from the entity. |
| `toJsonObject(): JsonSerializedData` | Method | Serializes the current state of the behavior into a structured JSON object. |
| `fromJson(jsonObject: JsonSerializedData): void` | Method | Deserializes the behavior's state from a provided JSON object. |
| `clone(): EntityBehaviour | null` | Method | Creates a deep copy of the behavior instance; must be overridden for custom cloning. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class manages state transitions through lifecycle methods (`initialize`, `update`, `destroy`). Serialization is handled by overriding `toJsonObject` and `fromJson` to preserve runtime state like `active` and `uuid`. The `transform` getter provides encapsulated access to the parent entity's transformation data.
- **Side Effects:** Mutates internal state (`_initialized`, `active`, `_uuid`) and relies on the existence of the `parent` entity to access its `transform`.
- **Error Handling:** The `initialize` method returns a boolean, suggesting a potential success/failure path, though no explicit exceptions are thrown or caught within the base class logic.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `uuid` (for `uuidv4`)
- **Internal:** [Transform](/core/transform.md), [SceneEntity](/entities/entity.md), [JsonSerializable](/core/json-serializable.md), [JsonSerializedData](/interfaces/json-serialized-data.md), [RenderLayer](/enums.md)