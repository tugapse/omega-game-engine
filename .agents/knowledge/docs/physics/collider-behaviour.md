# ColliderBehaviour (`src/physics/collider-behaviour.ts`)

This file defines the `ColliderBehaviour`, which attaches a collision shape to an entity, determining how it interacts physically within the simulation.

## Look here to
- How do I change the default collision shape (e.g., from 'box' to 'sphere')?
- Where do I set the friction or restitution properties for a collider?
- How is the `ColliderBehaviour` initialized and connected to the `PhysicsWorld`?
- What properties control if this collider only detects overlaps (`sensor`) or reports forces?
- How should I modify the serialization/deserialization process for `ColliderBehaviour`?

## Not here
- The base logic for entity behavior: defined in [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The structure for data serialization: defined in [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md).
- The definition of the physics world itself: referenced via `PhysicsWorld` in this file.

## How it works
### Initialization Flow
1. An instance of `ColliderBehaviour` is created, optionally accepting a `ColliderShape`.
2. If `initialize()` is called, it ensures `this.world` is set to `PhysicsWorld.main` if null.
3. It calls `this.world?._addCollider(this)` to register the collider with the physics world.
4. `super.initialize()` is called to complete the base entity behavior initialization.

### Serialization Flow
1. `toJsonObject()` is called, which merges the base object's serialization with `serializeAutomatically()`.
2. It explicitly serializes `shape` using `plainShape()` and includes `offset`.
3. `fromJson()` reads the serialized data, calls `deserializeAutomatically()`, and then reconstructs `this.shape` and `this.offset` from the input object.

## Changing it
### Changing Default Collision Shape
1. Modify the default value of `shape` in the `ColliderBehaviour` class definition.
2. If the shape needs to be dynamic, ensure the constructor accepts and uses the new shape definition.

### Customizing Contact Event Handling
1. Set the `onContact` property on the `ColliderBehaviour` instance.
2. Ensure the callback function adheres to the `(event: ContactEvent, other: ColliderBehaviour) => void` signature.

## Contracts & pitfalls
- The `shape` property must be convertible to a plain object structure via `plainShape()` for serialization.
- `mass` defaults to 0, meaning mass is derived from the associated `RigidBodyBehaviour` or `density`.
- If `world` is null during initialization, a warning is logged if the parent scene is running, indicating the collider might not be correctly registered.
- The `_handle` and `_body` properties are internal and should not be modified directly by external logic.

## Configuration
No configuration.
