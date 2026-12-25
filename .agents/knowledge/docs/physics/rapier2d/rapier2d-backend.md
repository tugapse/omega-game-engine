# Rapier2DBackend (`src/physics/rapier2d/rapier2d-backend.ts`)

This file implements the `PhysicsBackend` interface using the `@dimforge/rapier2d-compat` library to provide 2D physics simulation capabilities.

## Look here to
- How to initialize the Rapier2D backend module using `Rapier2DBackend.load`.
- Where to find the `Rapier2DWorld` instance after loading the backend.
- How to translate high-level physics descriptions (`BackendBodyDesc`, `BackendColliderDesc`) into Rapier2D structures.
- How to perform raycasting within the 2D plane using `Rapier2DWorld.raycast`.
- Where to set the gravity vector for the physics world.

## Not here
- The definition of `BackendBodyDesc` or `BackendColliderDesc` (defined in `../physics-backend`).
- The specific implementation details of `PlaneShapes` or `PlaneValues` (defined in `./plane-shapes` and `./plane-values`).
- The full API for the underlying `@dimforge/rapier2d-compat` module (`R`).

## How it works
### Initializing the Backend
1. Call `Rapier2DBackend.load(rapier)` to asynchronously initialize the underlying WebAssembly module (`rapier.init()`).
2. Instantiate `Rapier2DBackend` with the initialized `rapier` module.

### Creating a Physics World
1. Call `Rapier2DBackend.createWorld(gravity)` on the backend instance.
2. This returns a `Rapier2DWorld` instance, which initializes the `R.World` using `PlaneValues.vector(gravity)` and an `R.EventQueue`.

### Stepping the Simulation
1. Call `Rapier2DWorld.step(dt)` on the world instance.
2. This sets `this.world.timestep = dt` and executes `this.world.step(this.events)`.

### Creating a Rigid Body
1. Call `Rapier2DWorld.createBody(d)` with a `BackendBodyDesc`.
2. The function determines the Rapier body type (`RigidBodyDesc.dynamic()`, `RigidBodyDesc.kinematicPositionBased()`, or `RigidBodyDesc.fixed()`) based on `d.type`.
3. It configures translation, rotation, damping, CCD, and gravity scale from `d`.
4. It sets the body's enabled translations based on `d.freezePosition`.
5. It locks rotations if `d.freezeRotation[2]` is true.
6. The resulting body handle is stored in `this.depth` mapping the handle to the body's initial Z position.

### Creating a Collider
1. Call `Rapier2DWorld.createCollider(d, body)` with a `BackendColliderDesc` and optional parent body handle.
2. `PlaneShapes.desc` is used to create the Rapier shape description.
3. Translation, rotation, friction, and restitution are set from `d`.
4. Mass/Density is set based on `d.mass`.
5. Active events are configured based on `d.contactEvents` and `d.contactForceThreshold`.
6. The collider is created in the world, optionally parented to the body retrieved via `this.world.getRigidBody(body)`.

### Raycasting
1. Call `Rapier2DWorld.raycast(origin, direction, maxDistance, solid, ignore?)`.
2. The direction vector is normalized to create `dir`.
3. `this.world.castRayAndGetNormal` is called using a `R.Ray` constructed from `origin` and `dir`.
4. If a hit occurs, a `BackendRaycastHit` is constructed, ensuring the point's Z coordinate retains the origin's depth.

## Changing it
### Modifying Rigid Body Creation Logic
1. Locate `Rapier2DWorld.createBody`.
2. Adjust the logic determining the Rapier body type based on `d.type` if new body types need support.
3. If new properties need to be exposed, update `BackendBodyDesc` in `../physics-backend` and ensure the corresponding setter logic is added here.

### Changing Collision Event Handling
1. Locate `Rapier2DWorld.createCollider`.
2. Modify the logic that sets `events` based on `d.contactEvents` or `d.contactForceThreshold` if new event types are required.
3. Ensure any new event types are supported by the `R.ActiveEvents` enumeration in the underlying Rapier module.

## Contracts & pitfalls
- The `depth` map stores the Z position of a body handle; this value is used when retrieving poses via `getBodyPose` and setting kinematic targets via `setKinematicTarget`.
- `getBodyPose` assumes that if `this.depth.get(body)` is null, the Z position defaults to 0.
- `setAngularVelocity` expects the input `velocity` vector to have its Z component used as the angular velocity.
- Raycasting ignores the Z component of the input direction vector when calculating the 2D direction, but the resulting hit point retains the origin's Z depth.

## Configuration
No configuration.
