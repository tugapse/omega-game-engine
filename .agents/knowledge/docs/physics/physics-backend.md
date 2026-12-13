# PhysicsBackend (`src/physics/physics-backend.ts`)

This file defines the abstract interface (`PhysicsBackend`) that decouples the core simulation logic from the specific physics engine implementation (e.g., Rapier). It provides the necessary contracts for creating, manipulating, and stepping a physics simulation world.

## Look here to
- How do I swap out the underlying physics engine (e.g., from Rapier to Bullet)?
- What are the exact data structures required to describe a rigid body or collider for the backend?
- Where do I find the method to advance the simulation by a specific time step?
- How do I query for collisions or perform raycasts within the simulated world?

## Not here
- The concrete implementation of the physics engine logic itself (e.g., Rapier integration).
- The high-level system that decides *when* to call `step(dt)` (this is handled elsewhere, likely in `engine.ts`).
- The definition of the `vec3` and `quat` types (these come from `gl-matrix`).

## How it works
### Initializing the World
1. Call `PhysicsBackend.createWorld(gravity: vec3)` on an implementation of `PhysicsBackend`.
2. This returns a `PhysicsBackendWorld` instance, which is the handle to the active simulation.

### Simulation Step
1. Call `PhysicsBackendWorld.step(dt: number)` to advance the simulation by `dt` seconds.
2. After stepping, call `PhysicsBackendWorld.drainEvents(...)` to process contact events that occurred during the step.

### Body/Collider Management
1. Use `PhysicsBackendWorld.createBody(desc: BackendBodyDesc)` to register a new body, receiving a numeric handle.
2. Use `PhysicsBackendWorld.createCollider(desc: BackendColliderDesc, body: number | null)` to register a collider, linking it to an existing body handle or placing it in world space (`body: null`).
3. Use `PhysicsBackendWorld.removeBody(body: number)` or `PhysicsBackendWorld.removeCollider(collider: number)` to clean up entities.

### Kinematic Control
1. For bodies that must move via code, use `PhysicsBackendWorld.setKinematicTarget(body: number, position: vec3, rotation: quat)` to define the target pose for the next step.

## Changing it
### Swapping Physics Engines
1. Implement the `PhysicsBackend` interface in a new file (e.g., `src/physics/new-engine-backend.ts`).
2. Ensure the new implementation correctly maps `BackendBodyDesc` and `BackendColliderDesc` to the new engine's native structures.
3. Update the system that selects the backend (likely in `engine.ts`) to instantiate the new backend instead of the current one.

### Adding a New Collider Shape
1. Update the `ColliderShape` type definition in `src/physics/physics-backend.ts` to include the new shape variant.
2. Update the corresponding implementation within the concrete backend class (e.g., Rapier wrapper) to handle the new shape type during creation.

## Contracts & pitfalls
- The `PhysicsBackend` contract assumes that body and collider handles are opaque numeric identifiers managed by the backend.
- `BackendColliderDesc.position` and `BackendColliderDesc.rotation` are relative to the body unless `body` is `null` (world space).
- `BackendRaycastHit` is only valid immediately after a raycast call; its data is transient.
- `drainEvents` consumes the events from the last step; calling it twice without a new `step()` will yield no new events.

## Configuration
No configuration.
