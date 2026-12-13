# RigidBodyBehaviour (`src/physics/rigid-body-behaviour.ts`)

This file implements the `RigidBodyBehaviour`, which integrates an entity into a physics simulation world, allowing it to behave as a dynamic, kinematic, or fixed physical object.

## Look here to
- How do I change the default physics behavior (Dynamic, Kinematic, Fixed) for an entity?
- Where do I set the mass or damping properties for a rigid body?
- How do I apply an external force or impulse to the body during simulation?
- What is the correct way to move the body instantly without interpolation using `teleport`?
- How do I ensure the body is correctly registered with the `PhysicsWorld` upon initialization?

## Not here
- The definition of the physics world itself: managed by `PhysicsWorld` ([./physics-world.md]).
- The base behavior structure: defined in `EntityBehaviour` ([./behaviours/entity-behaviour.md]).
- The structure for saving/loading state: defined in `JsonSerializedData` ([./interfaces/json-serialized-data.md]).

## How it works
### Initialization and World Joining
1. `initialize()` is called: The `world` property is set to `PhysicsWorld.main` if null.
2. A check warns if no `PhysicsWorld` exists when the scene is running.
3. `this.world?._addBody(this)` registers the entity's body with the physics world.
4. `super.initialize()` completes the base entity setup.

### Simulation Interaction (State Retrieval/Modification)
1. To get the backend physics handle, `backend()` checks if `this.world` is set and calls `this.world.flush()` if the handle (`_handle`) is invalid.
2. Velocity and force modifications (`setLinearVelocity`, `addForce`, etc.) call the corresponding methods on the returned backend world using `this._handle`.
3. `teleport()` updates the entity's transform and then calls `world.setBodyPose(this._handle, position, rotation)` on the backend, followed by `_resetPose()` to update internal tracking variables.

### Serialization
1. `toJsonObject()` merges the base serialization with data from `serializeAutomatically()`.
2. `fromJson()` calls `super.fromJson()` followed by `deserializeAutomatically(jsonObject)` to restore state.

## Changing it
### Changing Body Type and Mass
1. Modify `bodyType` (e.g., from `RigidBodyType.Dynamic` to `RigidBodyType.Kinematic`).
2. Adjust `mass` or `linearDamping` before the body is created/initialized.
3. Note: Later changes to these properties require creating a new body.

### Modifying Damping or CCD
1. Change `angularDamping` or `ccd` properties directly on the instance.
2. These changes are reflected in the simulation when the body is active.

## Contracts & pitfalls
- Changes to `bodyType` or `mass` must occur before the body is created/joined to the `PhysicsWorld`.
- `teleport()` requires the `world` to be established; if `world` is null, it defaults to `PhysicsWorld.main` upon `initialize()`.
- The `backend()` method ensures the physics world is flushed (`this.world.flush()`) if the body handle (`_handle`) is invalid before attempting to access backend methods.
- `_serializationIgnoreKeys` explicitly prevents `world`, `_handle`, and internal state vectors from being serialized/deserialized automatically.

## Configuration
No configuration.
