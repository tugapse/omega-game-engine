# RapierBackend (`src/physics/rapier-backend.ts`)

This file implements the `PhysicsBackend` interface using the `@dimforge/rapier3d-compat` module, providing all necessary methods to interact with a 3D physics simulation world.

## Look here to
- How to initialize the physics backend by loading the Rapier module.
- Where to find the `PhysicsBackendWorld` instance after initialization.
- How to create and configure a rigid body in the physics world.
- How to define and attach colliders to rigid bodies using various shapes (sphere, box, convexHull, etc.).
- How to advance the physics simulation using `step(dt)`.
- How to perform raycasts against the physics world.

## Not here
- The core physics simulation logic itself, which resides within the imported `@dimforge/rapier3d-compat` module.
- The definition of `BackendBodyDesc`, `BackendColliderDesc`, `ColliderShape`, or `PhysicsBackend` which are imported from `./physics-backend`.
- The logic for handling physics events, which is delegated to `RapierModule.EventQueue` and processed via `drainEvents`.

## How it works
### Initializing the Backend
1. Call `RapierBackend.load(rapier)`: This asynchronously calls `rapier.init()` to load the WebAssembly module and then instantiates `RapierBackend` with the initialized module.
2. Use the resulting `RapierBackend` instance to call `createWorld(gravity)`: This instantiates `RapierWorld`, which initializes the underlying `RapierModule.World` and `RapierModule.EventQueue`.

### Advancing the Simulation
1. Call `RapierWorld.step(dt)`: This sets the `world.timestep` to `dt` and then calls `world.step(this.events)`, advancing the simulation state.

### Creating a Rigid Body
1. Call `RapierWorld.createBody(d)`: This determines the Rapier body type (`Dynamic`, `Kinematic`, or `Fixed`) based on `d.type`.
2. It configures the Rapier body description (`desc`) using properties from `d` (position, rotation, damping, etc.).
3. It calls `this.world.createRigidBody(desc)` and returns the resulting handle.

### Creating a Collider
1. Call `RapierWorld.createCollider(d, body)`: This first calls `shapeDesc(d.shape)` to convert the generic `ColliderShape` into a Rapier-specific `ColliderDesc`.
2. It applies transformations and physics properties (friction, restitution, mass/density) to the description.
3. It sets active events based on `d.contactEvents` and `d.contactForceThreshold`.
4. It calls `this.world.createCollider(desc, parent)` where `parent` is derived from `body` if provided.

## Changing it
### Modifying Rigid Body Creation Behavior
1. Update the logic inside `RapierWorld.createBody` to change how `RigidBodyDesc` is instantiated (e.g., adding a new body type check).
2. Ensure that any new body type correctly maps to the corresponding Rapier body description constructor.
3. Verify that the input `BackendBodyDesc` structure is updated if new properties are required.

### Changing Shape Definitions for Colliders
1. Modify the `switch` statement within `RapierWorld.shapeDesc` to support a new `shape.type`.
2. Implement the necessary conversion logic to map the new shape data from `ColliderShape` to the appropriate `RapierModule.ColliderDesc` constructor.
3. If the new shape requires custom data handling (like `heightfield`), ensure the data transformation logic is correct.

## Contracts & pitfalls
- The `RapierBackend` relies on the caller providing a fully initialized Rapier module via `RapierBackend.load()`.
- `createBody` relies on `d.freezePosition` and `d.freezeRotation` being arrays of length 3 to correctly set translation/rotation enablement flags.
- `shapeDesc` throws an error if `convexHull` points are degenerate; input shapes must be valid.
- `raycast` assumes `direction` is normalized internally, but the caller should provide a valid direction vector.
- `drainEvents` requires the caller to provide callbacks that correctly handle the body/collider handles passed by the physics engine.

## Configuration
No configuration.
