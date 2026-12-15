# RapierBackend (`src/physics/rapier-backend.ts`)

This file implements the `PhysicsBackend` interface using the `@dimforge/rapier3d-compat` library, providing methods to create, simulate, and query a 3D physics world.

## Look here to
- How do I initialize the Rapier backend, including loading the WebAssembly module?
- Where is the logic to convert a `ColliderShape` into a Rapier-compatible description?
- How can I advance the physics simulation using `step(dt)`?
- What are the handles used for rigid bodies and colliders in this system?
- How do I perform a raycast query against the physics world?
- How should I handle collision and contact force events after simulation steps?

## Not here
- The core engine loop or overall system orchestration: handled in [engine.md](/engine.md).
- The definition of physics body/collider descriptions: defined in `./physics-backend`.
- The specific implementation details of `gl-matrix` types: imported from `gl-matrix`.

## How it works
### Initializing the Backend
1. Call `RapierBackend.load(rapier)`: This asynchronously calls `rapier.init()` to load the WebAssembly module, then instantiates `RapierBackend` with the initialized module.
2. Call `RapierBackend.createWorld(gravity)`: This uses the initialized backend instance to create a `RapierWorld`, which sets up the internal `RapierModule.World` and `RapierModule.EventQueue`.

### Simulating the World
1. Call `RapierWorld.step(dt)`: This sets the `world.timestep` to `dt` and then calls `world.step(this.events)` to advance the simulation.

### Creating a Rigid Body
1. Call `RapierWorld.createBody(d)`: It checks `d.type` against `RigidBodyType` to select the correct Rapier descriptor (`dynamic`, `kinematicPositionBased`, or `fixed`).
2. It configures the descriptor using properties from `d` (position, rotation, damping, etc.).
3. It calls `this.world.createRigidBody(desc)` and returns the resulting handle.

### Creating a Collider
1. Call `RapierWorld.createCollider(d, body)`: It first calls `shapeDesc(d.shape)` to convert the shape description.
2. It configures the collider descriptor using `d`'s properties (friction, restitution, mass/density).
3. It sets active events based on `d.contactEvents` and checks for contact force thresholds.
4. It calls `this.world.createCollider(desc, parent)` where `parent` is derived from `body` if provided.

### Retrieving Body Pose
1. Call `RapierWorld.getBodyPose(body, position, rotation)`: It retrieves the `RapierModule.RigidBody` using `this.world.getRigidBody(body)` and extracts its translation and rotation, populating the output `vec3` and `quat`.

### Raycasting
1. Call `RapierWorld.raycast(origin, direction, maxDistance, solid)`: It normalizes the input `direction`, creates a `RapierModule.Ray`, and calls `this.world.castRayAndGetNormal`.
2. If a hit occurs, it constructs and returns a `BackendRaycastHit` containing the collider handle, distance, calculated point, and normal.

## Changing it
### Changing Rigid Body Creation Logic
1. Modify `RapierWorld.createBody(d)`: Adjust the logic that selects between `RigidBodyDesc.dynamic()`, `RigidBodyDesc.kinematicPositionBased()`, or `RigidBodyDesc.fixed()` based on `d.type`.
2. Ensure that any changes to the expected properties in `BackendBodyDesc` are reflected here.

### Modifying Collider Shape Conversion
1. Modify `RapierWorld.shapeDesc(shape)`: Update the `switch` statement to handle a new `shape.type` (e.g., 'mesh') by calling the appropriate Rapier descriptor constructor.
2. If adding a new shape type, ensure the corresponding data structure in `ColliderShape` is updated elsewhere.

### Altering Simulation Step Behavior
1. Modify `RapierWorld.step(dt)`: Change how `dt` is passed to `this.world.timestep` or alter the call to `this.world.step(this.events)` if different event handling is required during the step.

## Contracts & pitfalls
- The `RapierBackend` constructor requires a fully initialized Rapier module object; failure to call `RapierBackend.load()` first will cause runtime errors.
- `shapeDesc` throws an error if a `convexHull` is degenerate; inputs must guarantee valid points.
- `createCollider` relies on `body` handle being valid if not null; accessing `this.world.getRigidBody(body)` for an invalid handle will result in `undefined` for `parent`.
- `getBodyPose` and `setBodyPose` rely on the provided `body` handle existing in the world; if the handle is stale, the underlying Rapier call will fail or return incorrect data.

## Configuration
No configuration.
