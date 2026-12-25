# RapierBackend (`src/physics/rapier-backend.ts`)

This file implements the physics simulation backend using the Rapier 3D engine, handling world creation, rigid body manipulation, collision detection, and event draining.

## Look here to
- How to initialize the physics engine by loading the Rapier module.
- Where to find the `createBody` logic for setting dynamic, kinematic, or fixed rigid bodies.
- How to translate a generic `ColliderShape` into a Rapier-specific collider description.
- What parameters are needed to advance the simulation using `step(dt)`.
- How to perform a raycast query against the physics world.
- Where to hook into collision or contact force events after simulation steps.

## Not here
- The core physics simulation logic itself; this file interfaces with the external Rapier module ([@dimforge/rapier3d-compat](/node_modules/@dimforge/rapier3d-compat)).
- The definition of `BackendBodyDesc`, `BackendColliderDesc`, or `PhysicsBackend` which are imported from `./physics-backend`.
- The specific data structures like `ColliderShape` which are used as input.

## How it works
### Initializing the Backend
1. Call `RapierBackend.load(rapier)`: This asynchronously calls `rapier.init()` to load the WebAssembly module, and then instantiates `RapierBackend` with the initialized module.

### Creating a Physics World
1. Call `RapierBackend.createWorld(gravity)`: This instantiates `RapierWorld`, which internally creates a `RapierModule.World` using the provided Rapier module instance (`R`) and the initial gravity vector.

### Advancing Simulation
1. Call `RapierWorld.step(dt)`: This sets the world's timestep to `dt` and then calls `this.world.step(this.events)` to advance the physics simulation, processing events via the internal `EventQueue`.

### Creating a Rigid Body
1. Call `RapierWorld.createBody(d)`: This determines the correct Rapier body description (`RigidBodyDesc.dynamic()`, `.kinematicPositionBased()`, or `.fixed()`) based on `d.type`.
2. It then configures the description using properties from `d` (position, rotation, damping, etc.).
3. Finally, `this.world.createRigidBody(desc)` is called, and the resulting handle is returned.

### Creating a Collider
1. Call `RapierWorld.createCollider(d, body)`: This first calls `shapeDesc(d.shape)` to convert the generic shape into a Rapier `ColliderDesc`.
2. It configures the collider description with position, rotation, friction, and restitution.
3. It checks `d.contactEvents` and `d.contactForceThreshold` to set active events on the description.
4. It calls `this.world.createCollider(desc, parent)` where `parent` is derived from `body` if provided.

### Raycasting
1. Call `RapierWorld.raycast(origin, direction, maxDistance, solid, ignore)`: The direction vector is normalized.
2. `this.world.castRayAndGetNormal` is called with the ray parameters.
3. If a hit occurs, a `BackendRaycastHit` object is constructed using the hit time, point, and normal.

### Draining Events
1. Call `RapierWorld.drainEvents(onContact, onContactForce)`: This calls `this.events.drainCollisionEvents` and `this.events.drainContactForceEvents`, passing the provided callbacks to process accumulated events.

## Changing it
### Modifying Rigid Body Creation Parameters
1. Update the logic within `RapierWorld.createBody` to support new body types or properties by modifying the conditional checks against `d.type` or adding new setters to the `RigidBodyDesc` configuration chain.
2. Ensure any new properties map correctly to the underlying Rapier API calls.

### Changing Collider Shape Handling
1. Modify the `switch` statement inside `RapierWorld.shapeDesc` to recognize a new `shape.type`.
2. Implement the necessary Rapier constructor (e.g., `ColliderDesc.newShape(...)`) for the new type.
3. If the new shape requires specific data transformation (like `heightfield`), implement the required data marshalling logic.

### Altering Physics Step Behavior
1. Modify `RapierWorld.step(dt)` to change how `dt` is used or how the event queue is passed to `this.world.step()`.
2. If simulation parameters need to be changed globally, update `RapierWorld.setGravity(gravity)` or modify the initial gravity passed to the constructor.

## Contracts & pitfalls
- `RapierBackend.load` requires the input `rapier` object to have an `init(): Promise<void>` method.
- `RapierWorld.createBody` relies on `d.type` matching one of the defined `RigidBodyType` values to correctly select the Rapier body description constructor.
- `RapierWorld.shapeDesc` throws an error if a `convexHull` shape is degenerate (i.e., if `!desc` is true after construction).
- `RapierWorld.createCollider` assumes that if `d.mass > 0`, mass is set; otherwise, density is set.
- `RapierWorld.raycast` requires the `ignore` array to contain handles if filtering is needed, and the callback must correctly map handles to the `ignore` array check.

## Configuration
No configuration.
