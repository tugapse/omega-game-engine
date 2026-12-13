# ColliderBehaviour (`src/physics/collider-behaviour.ts`)

This file defines the `ColliderBehaviour`, which attaches a collision shape to an entity, allowing it to participate in physics interactions within the `PhysicsWorld`.

## Look here to
- How to define the shape and offset for a new collider?
- Where is the logic for joining the collider to the `PhysicsWorld`?
- How do I configure collision properties like `friction` or `restitution`?
- What is the difference between a standard collider and a sensor collider?
- How is the collider serialized/deserialized for saving?

## Not here
- The base behavior logic: handled by `EntityBehaviour` ([behaviours/entity-behaviour.md]).
- The structure of saved data: defined in `JsonSerializedData` ([interfaces/json-serialized-data.md]).
- The physics world implementation: defined in `PhysicsWorld` (referenced in `physics-world.ts`).

## How it works
### Initialization Flow
1. Instantiation: `ColliderBehaviour` is created, optionally receiving a `ColliderShape`.
2. `initialize()`: The instance checks if `this.world` is set; if not, it defaults to `PhysicsWorld.main`.
3. World Joining: `this.world?._addCollider(this)` registers the collider with the physics world.
4. Base Initialization: `super.initialize()` is called.
### Destruction Flow
1. `destroy()`: `this.world?._removeCollider(this)` unregisters the collider from the physics world.

## Changing it
### Modifying default collision properties
1. Change the default values for `friction`, `restitution`, or `density` directly on the `ColliderBehaviour` class definition.
2. If the change needs to be conditional, override the constructor logic.
### Implementing custom contact handling
1. Set the `onContact` property on the instance to provide a callback function.
2. Ensure the callback signature matches `(event: ContactEvent, other: ColliderBehaviour) => void`.

## Contracts & pitfalls
- The `shape` is sized in the entity's local units and scales with the entity's scale.
- If `world` is null during initialization, the collider relies on `PhysicsWorld.main` being available when the scene runs.
- The `body` property returns `null` if the collider is fixed (i.e., not attached to a `RigidBodyBehaviour`).
- `_serializationIgnoreKeys` explicitly excludes `world`, `onContact`, `_handle`, and `_body` from automatic serialization.

## Configuration
No configuration.
