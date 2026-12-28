# PhysicsBackend (`src/physics/physics-backend.ts`)

This file defines the abstract interface (`PhysicsBackend`) that acts as the contract between the application logic and any specific physics engine implementation (like Rapier).

## Look here to
- How do I swap out the underlying physics engine implementation?
- What are the exact data structures required to define a rigid body or collider?
- Where do I find the methods to advance the simulation step and query body poses?
- How do I perform raycasts against the physics world?
- What are the constraints on `ColliderShape` types for terrain or meshes?

## Not here
- The concrete implementation details of the physics engine (e.g., Rapier-specific calls).
- The high-level logic for deciding *when* to call `createWorld` or `step`. This is handled elsewhere, likely in [engine.md](/engine.md).

## How it works
### Creating a Simulation World
1. Call `PhysicsBackend.createWorld(gravity: vec3)` on the backend implementation.
2. This returns a `PhysicsBackendWorld` instance, which manages the simulation state.
3. The world can be configured via `setGravity(gravity: vec3)`.
4. The simulation advances by calling `step(dt: number)`.

### Body and Collider Management
1. To create a body, call `PhysicsBackendWorld.createBody(desc: BackendBodyDesc)`, receiving a numeric handle.
2. To create a collider, call `PhysicsBackendWorld.createCollider(desc: BackendColliderDesc, body: number | null)`, receiving a numeric handle.
3. Bodies and colliders can be removed using `removeBody(body: number)` and `removeCollider(collider: number)`.

### State Query and Manipulation
1. Body pose is retrieved using `getBodyPose(body: number, position: vec3, rotation: quat)`.
2. Velocities can be queried (`getLinearVelocity`, `getAngularVelocity`) or set (`setLinearVelocity`, `setAngularVelocity`).
3. Kinematic bodies can have their target pose set via `setKinematicTarget(body: number, position: vec3, rotation: quat)`.
4. Forces and impulses can be applied using `addForce(body: number, force: vec3)` or `applyImpulse(body: number, impulse: vec3, point?: vec3)`.
5. The simulation state can be queried for activity using `isSleeping(body: number)`.

### Event Handling
1. Contact events are processed by calling `PhysicsBackendWorld.drainEvents(...)`, providing callbacks for contact start/end and contact force magnitude.
2. Raycasting is performed via `PhysicsBackendWorld.raycast(origin: vec3, direction: vec3, maxDistance: number, solid: boolean, ignore?: readonly number[], sensors?: boolean)`.

## Changing it
### Changing the Physics Engine Backend
1. Implement the `PhysicsBackend` interface in a new file (e.g., `RapierBackend.ts`).
2. Ensure the implementation correctly translates `BackendBodyDesc` and `BackendColliderDesc` into the underlying engine's types.
3. Update the system that selects the backend (likely in [engine.md](/engine.md)) to instantiate the new backend.

### Modifying Body Creation Parameters
1. Modify the `BackendBodyDesc` structure if new properties are needed for body creation.
2. Update the corresponding implementation in the concrete backend to handle the new property.
3. Update any calling code that constructs `BackendBodyDesc`.

## Contracts & pitfalls
- The engine code relies strictly on the numeric handles returned by `createBody` and `createCollider` to reference entities.
- `ColliderShape` definitions must adhere to the specific geometric requirements (e.g., `trimesh` is for fixed bodies only).
- `BackendColliderDesc.mass` overrides mass derived from `density` when positive.
- `raycast` returns `null` if no collision occurs within `maxDistance`.
- `drainEvents` must be called after simulation steps to process contacts.

## Configuration
No configuration.
