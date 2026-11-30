## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| PhysicsWorld | [src/physics/physics-world.ts](/src/physics/physics-world.ts) |

This component implements the core physics simulation engine, encapsulated within the `PhysicsWorld` class. Its primary responsibility is to manage the state, integration, and collision detection for all physical entities within a simulated environment, driven by an injected `PhysicsBackend`. It handles the time stepping logic, ensuring physics updates occur at a consistent rate regardless of frame rate fluctuations.

The `PhysicsWorld` acts as a central service within the application architecture. It integrates with the scene graph by implementing `SceneEntityBehaviour`, allowing it to be added to a scene and automatically advance the simulation during the update cycle. Entities participate by attaching `RigidBodyBehaviour` and `ColliderBehaviour` components to themselves, which register their physical properties with the world.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `PhysicsWorldOptions` | Interface | Defines configuration parameters for the physics world, including gravity, fixed time step, and interpolation settings. |
| `ContactEvent` | Interface | Data structure representing a contact event between two colliders, indicating if the contact started or ended. |
| `ContactForceEvent` | Interface | Data structure representing a contact force event, detailing the total force applied between two colliders. |
| `RaycastHit` | Interface | Structure containing the results of a raycast query, including the hit collider, entity, distance, point, and normal. |
| `PhysicsWorld` | Class | The main class managing the physics simulation. It implements `SceneEntityBehaviour` and provides methods to step the simulation, query physics data, and register event listeners. |
| `PhysicsWorld.main` | Static Property | A static reference to the currently active `PhysicsWorld` instance. |
| `PhysicsWorld.gravity` | Getter/Setter | Accessor for the world's gravity vector, which can be set to influence the simulation. |
| `PhysicsWorld.onContact` | Method | Registers a listener to be called upon contact events, returning an unsubscribe function. |
| `PhysicsWorld.onContactForce` | Method | Registers a listener to be called upon contact force events, returning an unsubscribe function. |
| `PhysicsWorld.onBeforeStep` | Method | Registers a listener to be called immediately before each fixed physics step, returning an unsubscribe function. |
| `PhysicsWorld.step` | Method | Advances the simulation by a given elapsed time, handling sub-stepping and interpolation. |
| `PhysicsWorld.stepOnce` | Method | Executes exactly one fixed physics step, useful for deterministic testing. |
| `PhysicsWorld.flush` | Method | Processes all bodies and colliders that have been added or modified since the last step, synchronizing them with the backend. |
| `PhysicsWorld.raycast` | Method | Performs a raycast query against the physics world, returning a `RaycastHit` or null. |
| `PhysicsWorld.beforeUpdate` | Method | Scene behaviour hook called before the update phase; triggers simulation stepping if not paused. |
| `PhysicsWorld.afterUpdate` | Method | Scene behaviour hook called after the update phase. |
| `PhysicsWorld.beforeDraw` | Method | Scene behaviour hook called before the drawing phase. |
| `PhysicsWorld.afterDraw` | Method | Scene behaviour hook called after the drawing phase. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The simulation operates on a fixed time step (`fixedTimeStep`) managed by an accumulator. The `step` method iteratively calls `stepOnce` until the accumulator is depleted or `maxSubSteps` is reached. `stepOnce` first flushes pending changes, applies kinematic constraints, runs the backend's `step`, and then reads back the resulting poses. Event dispatching occurs after the step using the backend's event drain mechanism.
- **Side Effects:** The component heavily mutates external state by interacting with the injected `PhysicsBackend` instance (`this.world`). It modifies the transforms of `RigidBodyBehaviour` instances (`body.transform.worldPosition`, `body.transform.worldRotationQuat`) during the `writeTransforms` phase. It also manages internal sets and maps (`bodies`, `colliders`, `pendingBodies`, etc.) which represent the active state of the simulation.
- **Error Handling:** The `destroy` method explicitly handles cleanup by setting handles to -1 and calling `this.world.destroy()`, preventing resource leaks. The `step` method includes logic to cap the accumulator if `maxSubSteps` is reached, preventing simulation "snowballing" from extremely slow frames.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../behaviours/entity-behaviour](/../behaviours/entity-behaviour.md), [../entities/entity](/../entities/entity.md), [../interfaces/scene-behaviour](/../interfaces/scene-behaviour.md), [./collider-behaviour](/./collider-behaviour.md), [./physics-backend](/./physics-backend.md)