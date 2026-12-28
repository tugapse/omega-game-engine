# Rapier2DBackend (`src/physics/rapier2d/rapier2d-backend.ts`)

This file implements the `PhysicsBackend` interface using the `@dimforge/rapier2d-compat` library to handle 2D physics simulations where movement occurs in the XY plane.

## Look here to
- How to initialize the Rapier2D backend by loading the WebAssembly module.
- How to create a new physics world instance with specified gravity.
- How to translate high-level physics descriptions (`BackendBodyDesc`, `BackendColliderDesc`) into Rapier2D structures.
- Where to find the methods for setting and getting body poses, velocities, and applying forces.
- How to perform raycasts within the 2D plane using the backend.
- How to process collision and contact force events from the simulation step.

## Not here
- The definition of `BackendBodyDesc` or `BackendColliderDesc`: these are defined in `../physics-backend`.
- The specific implementation details of plane shapes: these are handled by `./plane-shapes`.
- The structure for plane values (like gravity vectors): these are handled by `./plane-values`.

## How it works
### Loading the Backend
1. Call `Rapier2DBackend.load(rapier)` to asynchronously initialize the underlying WebAssembly module via `rapier.init()`.
2. Instantiate `Rapier2DBackend` with the initialized `rapier` object.

### Creating a Physics World
1. Call `Rapier2DBackend.createWorld(gravity)` on an instance of `Rapier2DBackend`.
2. This instantiates `Rapier2DWorld`, which initializes the `R.World` using `PlaneValues.vector(gravity)` and an `R.EventQueue`.

### Stepping the Simulation
1. Call `Rapier2DWorld.step(dt)` on the world instance.
2. This sets `this.world.timestep = dt`.
3. The simulation advances by calling `this.world.step(this.events)`.

### Creating a Body
1. Call `Rapier2DWorld.createBody(d)` with a `BackendBodyDesc`.
2. Determine the Rapier2D body type (`RigidBodyDesc.dynamic()`, `RigidBodyDesc.kinematicPositionBased()`, or `RigidBodyDesc.fixed()`) based on `d.type`.
3. Configure the description using properties from `d` (position, rotation, damping, etc.).
4. Create the body using `this.world.createRigidBody(desc)` and store the body handle in `this.depth` mapped to the body's initial Z position.

### Creating a Collider
1. Call `Rapier2DWorld.createCollider(d, body)` with a `BackendColliderDesc` and optional parent body handle.
2. Generate the Rapier2D shape description using `PlaneShapes.desc(this.R, d.shape)`.
3. Configure the description with friction, restitution, and sensor flags from `d`.
4. Set active events based on `d.contactEvents` and `d.contactForceThreshold`.
5. Create the collider using `this.world.createCollider(desc, parent)` and return its handle.

### Raycasting
1. Call `Rapier2DWorld.raycast(origin, direction, maxDistance, solid, ignore?)`.
2. Normalize the `direction` vector to get `dir`.
3. Execute `this.world.castRayAndGetNormal` using a constructed `R.Ray` object.
4. If a hit occurs, construct and return a `BackendRaycastHit`, ensuring the point's Z coordinate retains the origin's depth.

## Changing it
### Changing the default gravity vector
1. Modify the `gravity` vector passed to `Rapier2DBackend.createWorld()`.
2. Alternatively, call `Rapier2DWorld.setGravity(newGravityVector)` on an existing world instance.

### Modifying body creation behavior
1. Adjust the logic within `Rapier2DWorld.createBody` to change how `RigidBodyDesc` is initialized (e.g., changing default damping or CCD settings).
2. Ensure that any changes to `d.freezePosition` or `d.freezeRotation` correctly map to `desc.enabledTranslations` and `desc.lockRotations()`.

### Changing collision event filtering
1. Modify the logic in `Rapier2DWorld.createCollider` to alter which `R.ActiveEvents` are set based on `d.contactEvents` or `d.contactForceThreshold`.

## Contracts & pitfalls
- The `depth` map in `Rapier2DWorld` relies on the body handle being valid for the corresponding Z position; ensure bodies are not removed or re-added without updating this map if Z position is critical for external systems.
- `getLinearVelocity` and `getAngularVelocity` return vectors where the Z component is zeroed out, as this is a 2D backend abstraction.
- When setting body poses (`setBodyPose`), the Z coordinate of the input `position` vector is used to update the internal `depth` map.
- `raycast` ignores the Z component of the input `direction` when calculating the normalized direction vector, effectively constraining the ray to the XY plane.

## Configuration
No configuration.
