# RigidBodyBehaviour (`src/physics/rigid-body-behaviour.ts`)

This file manages an entity's behavior as a rigid body within a physics simulation, handling initialization, state synchronization, and interaction with the physics world.

## Look here to
- How do I change the default `RigidBodyType` (Dynamic, Kinematic, Fixed) for this body?
- Where do I modify the damping or mass properties of the rigid body?
- How can I force the body to become active in the simulation using `wakeUp()`?
- What is the correct flow for setting the body's position and rotation instantly using `teleport()`?
- How do I ensure the body is properly removed from the physics world when the entity is destroyed?

## Not here
- The base behavior implementation: defined in [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The structure for saving/loading state: defined in [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.md).
- The definition of the physics world itself: referenced via `PhysicsWorld` in [src/physics/physics-world.ts](/src/physics/physics-world.ts).

## How it works
### Initialization Flow
1. `initialize()` is called: The instance attempts to set `this.world` to `PhysicsWorld.main` if it is null.
2. If a world is available, `this.world?._addBody(this)` registers the body with the physics world.
3. `super.initialize()` is called to complete the base entity initialization.

### Destruction Flow
1. `destroy()` is called: The instance calls `this.world?._removeBody(this)` to deregister the body from the physics world.

### State Retrieval/Modification Flow
1. To get velocity: Call `getLinearVelocity()` or `getAngularVelocity()`, which delegates to `this.backend()?.get...()` on the physics backend, falling back to zero vectors if the backend is unavailable.
2. To apply forces: Call `addForce(force)` to accumulate a force for the current step, followed by `resetForces()` to clear accumulated forces.
3. To move instantly: Call `teleport(position, rotation)`, which updates the entity's transform and then calls `world.setBodyPose()` on the backend, followed by `_resetPose()` to update internal caches.

## Changing it
### Changing Body Type and Physical Properties
1. Modify `bodyType` (e.g., from `RigidBodyType.Dynamic` to `RigidBodyType.Kinematic`) directly on the instance.
2. Adjust properties like `mass`, `linearDamping`, or `ccd` before the body is initialized via `initialize()`.
3. Note that changing these properties after initialization requires creating a new body.

### Modifying Velocity or Forces
1. To set velocity: Call `setLinearVelocity(velocity)` or `setAngularVelocity(velocity)`, which calls the corresponding method on the backend.
2. To apply impulse: Call `applyImpulse(impulse, point)` or `applyTorqueImpulse(impulse)` to apply instantaneous changes.

## Contracts & pitfalls
- Changes to physical properties (`mass`, `bodyType`, etc.) must occur *before* `initialize()` is called, as later changes require creating a new body.
- `teleport()` preserves current velocities; if you need a different velocity upon teleport, you must set it manually via `setLinearVelocity()`/`setAngularVelocity()` afterward.
- The `backend()` method flushes pending body additions (`this.world.flush()`) if `_handle` is invalid, which is a critical synchronization point.
- The `_resetPose` method updates both the internal cached pose and sets the entity's transform, ensuring consistency between the simulation and the entity state.

## Configuration
No configuration.
