# PhysicsBackend (`src/physics/physics-backend.ts`)

This file defines the abstract interface (`PhysicsBackend`) and associated data structures for decoupling the core simulation logic from the specific physics engine implementation (e.g., Rapier).

## Look here to
- How do I swap out the underlying physics engine without changing the rest of the application?
- What are the exact data structures (`ColliderShape`, `BackendBodyDesc`, etc.) required to initialize a body or collider?
- Where is the flow for advancing the simulation step (`step(dt)`) and querying contacts?
- How do I perform a raycast query against the physics world?

## Not here
- The concrete implementation details of the physics engine (e.g., Rapier-specific calls): these are hidden behind the `PhysicsBackend` interface.
- The high-level logic for deciding *when* to call `createWorld` or `step`: this is likely handled in `engine.ts`.

## How it works
### Creating a Simulation World
1. Call `PhysicsBackend.createWorld(gravity: vec3)` on the backend implementation.
2. This returns a `PhysicsBackendWorld` instance, which represents the active simulation environment.

### Advancing Simulation
1. Call `PhysicsBackendWorld.setGravity(gravity: vec3)` to set global gravity.
2. Call `PhysicsBackendWorld.step(dt: number)` to advance the simulation by the time step `dt`.

### Body/Collider Management
1. To create a body, call `PhysicsBackendWorld.createBody(desc: BackendBodyDesc)`, receiving a numeric handle.
2. To create a collider, call `PhysicsBackendWorld.createCollider(desc: BackendColliderDesc, body: number | null)`, receiving a numeric handle.
3. Bodies and colliders can be removed using `removeBody(body: number)` and `removeCollider(collider: number)`.

### Querying State
1. To get the current pose, call `PhysicsBackendWorld.getBodyPose(body: number, position: vec3, rotation: quat)`.
2. To query for intersections, call `PhysicsBackendWorld.raycast(origin: vec3, direction: vec3, maxDistance: number, solid: boolean)`, which returns a `BackendRaycastHit` or `null`.
3. To process events, call `PhysicsBackendWorld.drainEvents(...)` providing callbacks for contact start/end and contact force.

## Changing it
### Implementing a New Physics Backend
1. Define a class that implements `PhysicsBackend`.
2. Implement `createWorld(gravity: vec3)` to instantiate and return a concrete `PhysicsBackendWorld` implementation (e.g., wrapping Rapier calls).
3. Implement all methods on `PhysicsBackendWorld` (`step`, `createBody`, `raycast`, etc.) by translating the abstract calls into the underlying engine's API.

## Contracts & pitfalls
- The engine code must only interact with the interfaces defined here (`PhysicsBackend`, `PhysicsBackendWorld`) and never directly with the underlying engine implementation.
- Body and collider identifiers are opaque numeric handles; they must be tracked and managed correctly across calls.
- `ColliderShape` definitions must accurately represent the geometry expected by the underlying engine.
- `drainEvents` requires providing two specific callbacks: one for contact state change and one for contact force magnitude.

## Configuration
No configuration.
