# ColliderBehaviour (`src/physics/collider-behaviour.ts`)

This file defines the `ColliderBehaviour`, which manages the physical collision shape and properties of an entity within the physics simulation.

## Look here to
- How do I change the default collision shape or its properties like friction or restitution?
- Where is the logic to ensure the collider is correctly added/removed from the physics world?
- How should I modify the serialization/deserialization process for `ColliderBehaviour`?
- What is the difference between a fixed collider and one attached to a rigid body?

## Not here
- The definition of the base entity behavior: see [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The structure of serialized data: see [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The definition of the physics world and contact events: see [physics/physics-world.md](/physics/physics-world.md).

## How it works
### Initializing the Collider
1. An instance of `ColliderBehaviour` is created, optionally accepting a `ColliderShape`.
2. Upon calling `initialize()`, the instance checks for an existing `PhysicsWorld`; if none exists, it defaults to `PhysicsWorld.main`.
3. The collider is added to the world via `this.world?._addCollider(this)`.
4. `super.initialize()` is called to complete the base class initialization.

### Destroying the Collider
1. Upon calling `destroy()`, the collider is removed from the physics world via `this.world?._removeCollider(this)`.

### Serialization Flow
1. `toJsonObject()` combines the base object's serialization with the collider's specific data, ensuring the shape is converted to a plain structure using `ColliderBehaviour.plainShape()`.
2. `fromJson()` first calls `super.fromJson()`, then deserializes the remaining data, and finally reconstructs the `shape` and `offset` using `ColliderBehaviour.plainShape()` and array copying.

## Changing it
### Modifying Default Collision Properties
1. Change the default values for `shape`, `friction`, `restitution`, `density`, or `mass` directly on the `ColliderBehaviour` class.
2. If the change needs to be conditional, modify the `constructor` logic.

### Altering Physics World Interaction
1. To change the default world used, modify the logic inside `initialize()` where `this.world ??= PhysicsWorld.main;` is executed.
2. To change how the collider is added/removed, modify the calls to `this.world?._addCollider(this)` or `this.world?._removeCollider(this)` within `initialize()` and `destroy()`.

## Contracts & pitfalls
- The `shape` property is local to the entity's scale and must be managed correctly during serialization/deserialization via `ColliderBehaviour.plainShape()`.
- The `world` property must be correctly set before `initialize()` is called if the scene is not running, otherwise a warning is logged.
- `_handle` and `_body` are internal state and should not be manipulated externally.
- `contactForceThreshold` defaults to -1, which signifies "off" for reporting contact forces.

## Configuration
No configuration.
