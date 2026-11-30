## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| ColliderBehaviour | [src/physics/collider-behaviour.ts](/src/physics/collider-behaviour.ts) |

This component defines the `ColliderBehaviour`, which represents a collision shape attached to an entity. Its primary responsibility is to define the physical boundaries of an entity within the simulation, allowing for collision detection and response. It manages properties like shape definition, offset, friction, restitution, and mass, determining how the entity interacts physically with other objects in the simulation.

This class serves as a core component within the physics subsystem, extending `EntityBehaviour` to integrate collision logic. It interacts heavily with the physics world, specifically joining and leaving the `PhysicsWorld` instance upon initialization and destruction. It relies on `RigidBodyBehaviour` to determine if it is part of a dynamic body or if it functions as a fixed collider.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ColliderBehaviour` | Class | Represents a collision shape on an entity. Manages shape properties, mass, and collision events. |
| `plainShape` | Function | Converts a `ColliderShape` object into a plain structure suitable for JSON serialization. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class initializes by setting up its reference to the `PhysicsWorld` (defaulting to `PhysicsWorld.main`). It registers itself with the world upon `initialize()` and unregisters upon `destroy()`. Serialization methods (`toJsonObject` and `fromJson`) handle the conversion of complex shape data into a plain format for persistence, ensuring that transient properties like `world` and `onContact` are excluded from saving.
- **Side Effects:** Mutates external state by calling `this.world?._addCollider(this)` and `this.world?._removeCollider(this)`, directly interacting with the `PhysicsWorld`. It also logs warnings if it attempts to initialize without an active `PhysicsWorld` in a running scene.
- **Error Handling:** It checks for the existence of `this.world` before attempting to add or remove the collider, preventing runtime errors if the physics world is not yet established.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [EntityBehaviour](/src/physics/behaviours/entity-behaviour.ts), [JsonSerializedData](/src/interfaces/json-serialized-data.ts), [ColliderShape](/src/physics/physics-backend.ts), [RigidBodyBehaviour](/src/physics/rigid-body-behaviour.ts), [ContactEvent](/src/physics/physics-world.ts), [PhysicsWorld](/src/physics/physics-world.ts)