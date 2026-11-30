## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **RapierBackend** | [physics/rapier-backend.ts](/physics/rapier-backend.ts) |

This component implements the `PhysicsBackend` interface, serving as a bridge between the application's physics abstraction layer and the external `@dimforge/rapier3d-compat` physics engine. Its primary responsibility is to manage the lifecycle and interaction with the Rapier physics simulation, allowing the game engine to utilize its rigid body dynamics, collision detection, and force application capabilities.

It functions as a specialized service within the engine's physics subsystem. It encapsulates the complexities of the Rapier module, providing a standardized API (`PhysicsBackendWorld`) that other parts of the engine, such as the scene manager or game logic, can consume without needing direct knowledge of the underlying WebAssembly bindings.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `RapierBackend` | Class | Implements `PhysicsBackend`. Manages the Rapier module instance and provides factory methods for creating physics worlds. |
| `RapierBackend.load` | Static Method | Asynchronously initializes the Rapier module (loading WebAssembly) and returns a configured `RapierBackend` instance. |
| `RapierBackend.createWorld` | Method | Creates and returns a new `PhysicsBackendWorld` instance, initialized with the provided gravity vector. |
| `RapierWorld` | Class | Implements `PhysicsBackendWorld`. Manages the state of a single physics simulation world, including bodies, colliders, and event queues. |
| `RapierWorld.setGravity` | Method | Updates the gravitational acceleration applied to all bodies within the world. |
| `RapierWorld.step` | Method | Advances the physics simulation by the specified time delta (`dt`), processing all internal physics updates. |
| `RapierWorld.createBody` | Method | Creates a new rigid body in the world based on the provided `BackendBodyDesc`, returning its unique handle. |
| `RapierWorld.removeBody` | Method | Removes a rigid body from the simulation using its handle. |
| `RapierWorld.createCollider` | Method | Creates a collider associated with an optional body, based on `BackendColliderDesc`, returning its unique handle. |
| `RapierWorld.removeCollider` | Method | Removes a collider from the simulation using its handle. |
| `RapierWorld.getBodyPose` | Method | Retrieves the current world pose (position and rotation) of a specified rigid body. |
| `RapierWorld.setBodyPose` | Method | Sets the position and rotation of a rigid body, typically used for external control or kinematic updates. |
| `RapierWorld.setKinematicTarget` | Method | Sets the target position and rotation for a body configured as kinematic. |
| `RapierWorld.getLinearVelocity` | Method | Retrieves the linear velocity vector of a specified rigid body. |
| `RapierWorld.setLinearVelocity` | Method | Sets the linear velocity vector of a specified rigid body. |
| `RapierWorld.getAngularVelocity` | Method | Retrieves the angular velocity vector of a specified rigid body. |
| `RapierWorld.setAngularVelocity` | Method | Sets the angular velocity vector of a specified rigid body. |
| `RapierWorld.applyImpulse` | Method | Applies an instantaneous impulse force to a body, optionally at a specific point. |
| `RapierWorld.applyTorqueImpulse` | Method | Applies an instantaneous torque impulse to a body. |
| `RapierWorld.addForce` | Method | Applies a continuous force to a body over the simulation step. |
| `RapierWorld.resetForces` | Method | Clears accumulated forces and torques on a specified body. |
| `RapierWorld.isSleeping` | Method | Checks if a body is currently in a sleeping state (inactive). |
| `RapierWorld.wakeUp` | Method | Forces a sleeping body to become active in the simulation. |
| `RapierWorld.raycast` | Method | Performs a raycast query against the physics world, returning hit information or null. |
| `RapierWorld.drainEvents` | Method | Processes and consumes all pending collision and contact force events from the simulation. |
| `RapierWorld.destroy` | Method | Cleans up all internal Rapier resources associated with the world and event queue. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `RapierBackend` acts as a factory, delegating world creation to `RapierWorld`. `RapierWorld` translates high-level `BackendBodyDesc` and `BackendColliderDesc` structures into the specific API calls required by the underlying `RapierModule`. It handles complex geometric shape conversions (e.g., converting `ColliderShape` types like 'sphere' or 'heightfield' into `RapierModule.ColliderDesc`). Physics simulation steps involve setting time steps and calling `world.step(events)`.
- **Side Effects:** The component interacts heavily with external state managed by the imported `RapierModule`, which involves loading WebAssembly modules and performing state mutations on the simulated physics world (e.g., applying forces, changing poses).
- **Error Handling:** The `shapeDesc` method explicitly throws an `Error` if a `convexHull` shape is deemed degenerate.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [./physics-backend](/physics/physics-backend.md)