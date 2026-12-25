# RigidBodyBehaviour (`src/physics/rigid-body-behaviour.ts`)

This file defines the `RigidBodyBehaviour`, which integrates an entity into a physics simulation as a rigid body, managing its physical properties and interactions within a `PhysicsWorld`.

## Look here to
- How to set the mass, damping, or gravity scale for a rigid body.
- Where to find the methods to apply forces or impulses to the body.
- How to change the axes that prevent movement or rotation (`freezePosition`/`freezeRotation`).
- How to ensure the body is registered and active in the `PhysicsWorld`.
- What the `teleport` method does regarding velocity preservation.

## Not here
- The definition of the physics backend implementation (e.g., `PhysicsWorld._backendWorld()`).
- The structure of the entity itself (handled by `EntityBehaviour` in [behaviours/entity-behaviour.md]).
- The general serialization format (defined in [interfaces/json-serialized-data.ts]).

## How it works
### Initialization Flow
1. `RigidBodyBehaviour.instanciate()` creates a new instance.
2. `initialize()` is called: it ensures `this.world` is set to `PhysicsWorld.main` if null.
3. It calls `this.world?._addBody(this)` to register the body with the physics world.
4. `super.initialize()` completes the base entity initialization.

### Body State Retrieval Flow
1. To get linear velocity, `getLinearVelocity()` calls `this.backend()?.getLinearVelocity(this._handle, out)`.
2. `this.backend()` checks if `this.world` is set; if `this._handle < 0`, it calls `this.world.flush()` before returning the backend world.

### Body Destruction Flow
1. `destroy()` is called, which executes `this.world?._removeBody(this)` to deregister the body.

## Changing it
### Modifying Body Dynamics (Mass, Damping, Gravity)
1. Change the `mass`, `linearDamping`, `angularDamping`, or `gravityScale` properties on the instance.
2. Note that changes to mass/damping require the body to be re-created if it is already in the physics world, unless only `freezePosition` or `freezeRotation` are changed.

### Implementing a Custom Physics World
1. If you need to use a specific `PhysicsWorld` instance instead of `PhysicsWorld.main`, set `this.world` before calling `initialize()`.
2. Ensure the custom world implements the necessary methods (`_addBody`, `_removeBody`, `_backendWorld`, etc.) expected by this class.

## Contracts & pitfalls
- Changes to `mass`, `linearDamping`, or `ccd` require creating a new body instance if the body is already active in the simulation.
- `freezePosition` and `freezeRotation` can be changed at any time, even if the body is dynamic, by calling `freeze()`.
- The `freeze()` method internally modifies the body's linear and angular velocities if the body is dynamic to match the frozen axes.
- The `backend()` method automatically calls `this.world.flush()` if `this._handle < 0`, which handles pending additions.
- `_handle` must be non-negative (`>= 0`) for `created` to be true.

## Configuration
No configuration.
