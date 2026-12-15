# PhysicsWorld (`src/physics/physics-world.ts`)

This file implements the `PhysicsWorld` class, which manages the entire physics simulation lifecycle, including stepping, collision detection, and event dispatching, using an injected `PhysicsBackend`.

## Look here to
- How do I configure the simulation step rate or gravity for `PhysicsWorld`?
- Where do I register callbacks for contact events or force events in the physics world?
- How should I ensure bodies and colliders are correctly synchronized with the physics backend before a step?
- What is the correct flow for calling `step()` versus relying on `beforeUpdate()`?
- How can I perform a raycast query against the current physics simulation state?

## Not here
- The definition of `PhysicsBackend` or its concrete implementations: See `physics/physics-backend.md` (implied by usage).
- The definition of `RigidBodyBehaviour` or `ColliderBehaviour`: These are used as inputs/state, see related behaviour files.
- The specific logic for how a body finds its nearest ancestor: Handled by the `findBody` helper function.

## How it works
### Simulation Step Flow
1. The simulation time is accumulated by adding `elapsed * timeScale` to `accumulator` within `step(elapsed)`.
2. A `while` loop executes `stepOnce()` as long as `accumulator` is greater than or equal to `fixedTimeStep` and `maxSubSteps` has not been reached.
3. Inside the loop, `stepOnce()` is called, which first calls `flush()` to synchronize pending changes.
4. `stepOnce()` executes the backend step (`this.world.step(this.fixedTimeStep)`), then updates dynamic body poses from the backend, and finally calls `dispatchEvents()`.
5. After the loop, `writeTransforms()` is called, using the remaining `accumulator` to calculate interpolation factor (`alpha`) for smooth rendering.

### Scene Update Flow
1. When the scene updates, `beforeUpdate(elapsed)` is called.
2. If `paused` is false, `step(elapsed)` is called, initiating the simulation step flow.
3. After the scene updates, `afterUpdate()` is called.

### Body/Collider Synchronization Flow (Flush)
1. `flush()` iterates over `pendingBodies` and calls `createBody()` for each.
2. It then groups `pendingColliders` by their associated body handle.
3. For each group, it calls `createCollider()`, passing the associated body and a calculated mass share.

## Changing it
### Adjusting Physics Step Timing
1. Modify `fixedTimeStep` or `maxSubSteps` within `PhysicsWorldOptions` passed to the constructor.
2. If changing `fixedTimeStep`, ensure any dependent systems relying on the old rate are updated.
3. If changing `maxSubSteps`, be aware that very slow frames might still cause simulation lag if the new limit is too low.

### Modifying Body Creation Logic
1. Change the logic inside `createBody(body: RigidBodyBehaviour)` to alter how `this.world.createBody` is called.
2. Ensure that if `body.transform` is null, the body is not created, as this is a required input for the backend call.

### Customizing Collider Shape Scaling
1. Modify the `scaleShape(shape: ColliderShape, s: vec3)` helper function.
2. Be careful when modifying the `heightfield` case, as it specifically checks `sy === 1` for height array scaling.

## Contracts & pitfalls
- Bodies and colliders must be set up *before* the next call to `step()` or `flush()`; setting transforms after this point will not affect the current step.
- `PhysicsWorld.main` must be set correctly in the constructor; if multiple instances are created, only the first one will be registered as `main`.
- When creating a collider, if the associated `RigidBodyBehaviour` has `mass <= 0`, the collider mass defaults to `shareOfMass` (which is calculated based on the number of colliders sharing the body).
- The `step()` function caps the accumulator if `maxSubSteps` is reached, preventing infinite catch-up loops at the cost of simulation accuracy for that frame.

## Configuration
No configuration.
