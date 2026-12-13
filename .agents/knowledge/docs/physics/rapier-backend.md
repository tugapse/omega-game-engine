# RapierBackend (`src/physics/rapier-backend.ts`)

This file implements the `PhysicsBackend` interface using the `@dimforge/rapier3d-compat` module to manage 3D physics simulations.

## Look here to
- How to initialize the physics world using `RapierBackend.load()`.
- Where to find the `RapierWorld` instance after loading the backend.
- How to translate a `BackendBodyDesc` into a Rapier rigid body.
- What parameters control collision events when creating a collider.
- How to perform a raycast query against the physics world.
- How to retrieve the current pose (position and rotation) of a rigid body.

## Not here
- The definition of `BackendBodyDesc` or `BackendColliderDesc` (see `physics/physics-backend.md`).
- The core engine loop logic that calls `step()` (see `engine.md`).
- The specific implementation details of `gl-matrix` vector/quaternion operations.

## How it works
### Loading the Backend
1. Call `RapierBackend.load(rapier)`: This asynchronously calls `rapier.init()` to load the WebAssembly module.
2. Upon successful initialization, a new `RapierBackend` instance is created, holding the initialized Rapier module.

### Creating a Physics World
1. Call `RapierBackend.createWorld(gravity)`: This instantiates a `RapierWorld`, passing the initialized Rapier module and the desired gravity vector.

### Stepping the Simulation
1. Call `RapierWorld.step(dt)`: This sets the timestep (`dt`) on the internal `world` and then calls `this.world.step(this.events)` to advance the physics simulation.

### Creating a Rigid Body
1. Call `RapierWorld.createBody(d)`: The function inspects `d.type` to select the correct Rapier body descriptor (`RigidBodyDesc.dynamic()`, `RigidBodyDesc.kinematicPositionBased()`, or `RigidBodyDesc.fixed()`).
2. It sets properties like translation, rotation, damping, and gravity scale based on `d`.
3. It returns the handle (`number`) of the created rigid body.

### Creating a Collider
1. Call `RapierWorld.createCollider(d, body)`: The function first calls `shapeDesc(d.shape)` to convert the abstract `ColliderShape` into a Rapier `ColliderDesc` based on the shape type ('sphere', 'box', 'trimesh', etc.).
2. It sets physical properties like friction and restitution.
3. It checks `d.contactEvents` and `d.contactForceThreshold` to configure active events on the collider.
4. It creates the collider in the world, optionally linking it to the provided `body` handle.

### Raycasting
1. Call `RapierWorld.raycast(origin, direction, maxDistance, solid)`: The input direction is normalized.
2. `this.world.castRayAndGetNormal` is called using a Rapier `Ray` object.
3. If a hit occurs, a `BackendRaycastHit` object is constructed using the impact time, point, and normal from the Rapier result.

### Draining Events
1. Call `RapierWorld.drainEvents(...)`: This calls `this.events.drainCollisionEvents` and `this.events.drainContactForceEvents` to execute the provided callbacks for contacts and contact forces.

## Changing it
### Modifying Body Creation Logic
1. Update the logic within `RapierWorld.createBody(d)` to handle a new `RigidBodyType` by adding a new branch to the `if/else if` chain, ensuring the corresponding Rapier descriptor is instantiated.
2. If the new type requires unique properties, update the property setting sequence within `createBody`.

### Changing Collider Shape Support
1. Update the `switch` statement inside `RapierWorld.shapeDesc(shape)` to include a new `case` for the desired shape type.
2. Implement the necessary conversion logic to map the new shape's data structure into a corresponding `RapierModule.ColliderDesc` constructor call.

## Contracts & pitfalls
- The `RapierBackend` constructor requires a fully initialized Rapier module object passed to it.
- `RapierWorld.createCollider` relies on `body` being a valid handle if it is not `null`, as it calls `this.world.getRigidBody(body)`.
- The `shapeDesc` method assumes specific data layouts for complex shapes like `heightfield` (e.g., matrix layout).
- `RapierWorld.removeCollider` uses `true` for the second argument in `this.world.removeCollider(c, true)`, which implies a specific removal behavior that should not be changed without understanding Rapier's internal state management.

## Configuration
No configuration.
