## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| RigidBodyBehaviour | [physics/rigid-body-behaviour.ts](/physics/rigid-body-behaviour.ts) |

This component implements the behavior necessary to treat an entity as a rigid body within a physics simulation environment. It manages the entity's physical properties such as mass, damping, gravity scaling, and collision detection settings, allowing it to interact dynamically with other objects in the simulated world.

It serves as a core physics controller within the application's entity system. It integrates the entity's transform with the state managed by the [PhysicsWorld](/physics/physics-world.md) and delegates the heavy computational lifting to an underlying physics backend, while exposing high-level control methods for manipulation like applying forces or teleporting.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `RigidBodyBehaviour` | Class | Manages an entity as a rigid body within a physics simulation. |
| `created` | Getter | Returns true if the body has been successfully created in the simulation backend. |
| `isSleeping` | Getter | Checks if the physics body is currently in a sleeping state. |
| `wakeUp` | Method | Explicitly wakes up the physics body from a sleeping state. |
| `getLinearVelocity` | Method | Retrieves the linear velocity of the body. |
| `setLinearVelocity` | Method | Sets the linear velocity of the body. |
| `getAngularVelocity` | Method | Retrieves the angular velocity of the body. |
| `setAngularVelocity` | Method | Sets the angular velocity of the body. |
| `applyImpulse` | Method | Applies an instantaneous impulse (change in momentum) to the body. |
| `applyTorqueImpulse` | Method | Applies an instantaneous torque impulse to the body. |
| `addForce` | Method | Applies a continuous force to the body that persists until forces are reset. |
| `resetForces` | Method | Clears all accumulated forces acting on the body for the current simulation step. |
| `teleport` | Method | Instantly moves and rotates the body and its entity, preserving current velocities. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class initializes by linking itself to a [PhysicsWorld](/physics/physics-world.md), registering itself with the world's body management system. It maintains internal state variables (`_position`, `_rotation`, etc.) that mirror the physics backend's state. Methods like `getLinearVelocity` act as wrappers, querying the backend via the `backend()` helper method, which ensures the body handle (`_handle`) is valid before querying. The `teleport` method bypasses standard physics integration to enforce an immediate pose change on both the entity and the physics body.
- **Side Effects:** Mutates the state of the external [PhysicsWorld](/physics/physics-world.md) by calling `_addBody` during initialization and `_removeBody` during destruction. It directly interacts with the physics backend to apply forces, set velocities, and manage body state.
- **Error Handling:** If `this.world` is null during initialization, it attempts to default to `PhysicsWorld.main`. If the backend is unavailable (e.g., before the world is fully set up), methods return default values (like `vec3.zero()`) or `null` gracefully.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [EntityBehaviour](/physics/behaviours/entity-behaviour.md), [JsonSerializedData](/physics/interfaces/json-serialized-data.md), [RigidBodyType](/physics/physics-backend.md), [PhysicsWorld](/physics/physics-world.md)