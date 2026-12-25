# PhysicsBackend (`src/physics/physics-backend.ts`)

This file defines the abstract interface (`PhysicsBackend`) that decouples the core simulation logic from the specific physics engine implementation (e.g., Rapier). It provides the contract for creating, manipulating, and querying a physics simulation world.

## Look here to
- How do I swap out the underlying physics engine (e.g., from Rapier to another engine)?
- What are the exact data structures required to define a rigid body or collider for the backend?
- Where do I find the methods to advance the simulation or query raycasts?
- How should I handle the creation and destruction of a physics world?

## Not here
- The concrete implementation of the physics engine logic (e.g., Rapier-specific calls): This is handled by concrete backend implementations that implement `PhysicsBackend`.
- The high-level orchestration of physics simulation: This is managed by components like `engine.ts` ([engine.md](/engine.md)).

## How it works
### Creating a Physics World
1. Call `PhysicsBackend.createWorld(gravity: vec3)` on an implementation of `PhysicsBackend`.
2. This returns a `PhysicsBackendWorld` instance, which represents the active simulation environment.

### Simulation Step
1. Call `PhysicsBackendWorld.setGravity(gravity: vec3)` to configure global gravity.
2. Call `PhysicsBackendWorld.step(dt: number)` to advance the simulation by the specified time step.

### Body/Collider Lifecycle
1. To create a body, call `PhysicsBackendWorld.createBody(desc: BackendBodyDesc)`, which returns a numeric body handle.
2. To create a collider, call `PhysicsBackendWorld.createCollider(desc: BackendColliderDesc, body: number | null)`, which returns a numeric collider handle.
3. To remove, call `PhysicsBackendWorld.removeBody(body: number)` or `PhysicsBackendWorld.removeCollider(collider: number)`.

### Querying and Interaction
1. To check for collisions, call `PhysicsBackendWorld.raycast(origin: vec3, direction: vec3, maxDistance: number, solid: boolean, ignore?: readonly number[])`.
2. To process events, call `PhysicsBackendWorld.drainEvents(...)`, providing callbacks for contact start/end and contact force magnitude.

## Changing it
### Swapping Physics Engines
1. Implement the `PhysicsBackend` interface in a new file, ensuring it adheres to all methods defined in `PhysicsBackend`.
2. Update the system that instantiates the backend (likely in `engine.ts` or a configuration layer) to use the new implementation instead of the current one.

### Modifying Body Creation Parameters
1. Modify the `BackendBodyDesc` interface definition if new properties are required for body creation.
2. Update any code that constructs `BackendBodyDesc` objects to include the new fields.

## Contracts & pitfalls
- The physics engine implementation must adhere strictly to the numeric handle system for bodies and colliders.
- `BackendBodyDesc.freezePosition` and `BackendBodyDesc.freezeRotation` must correctly map to the underlying engine's constraints.
- `ColliderShape` types must be correctly interpreted by the underlying engine; specifically, `trimesh` is noted as being for fixed bodies only.
- `PhysicsBackendWorld.drainEvents` requires providing callbacks for both contact start/end and contact force magnitude.

## Configuration
No configuration.
