# PhysicsWorld (`src/physics/physics-world.ts`)

This file implements the central `PhysicsWorld` class, which manages the simulation loop, physics backend interaction, and event dispatching for all rigid bodies and colliders within a scene.

## Look here to
- How do I configure the gravity or time step for the physics simulation?
- Where do I register listeners for contact events or contact forces?
- How is the physics simulation advanced frame-by-frame using `step(elapsed)`?
- What is the flow for adding or removing bodies and colliders during a physics step?
- How can I perform a raycast against the current physics world state?
- What must I know about the `PhysicsWorld.main` static instance?

## Not here
- The definition of individual physics bodies or colliders: handled by `RigidBodyBehaviour` and `ColliderBehaviour`.
- The implementation details of the physics backend: provided by the injected `PhysicsBackend` interface.
- The structure of scene entities: defined in `entities/entity.ts` ([entities/entity.md]).
- The interface for scene lifecycle hooks: defined in `interfaces/scene-behaviour.ts` ([interfaces/scene-behaviour.md]).

## How it works
### Simulation Advancement (step)
1. `step(elapsed)` is called, accumulating time into `accumulator` scaled by `timeScale`.
2. A `while` loop runs as long as `accumulator` is greater than or equal to `fixedTimeStep` and `maxSubSteps` has not been reached.
3. Inside the loop, `stepOnce()` is called, and `accumulator` is reduced by `fixedTimeStep`.
4. If `maxSubSteps` is hit, `accumulator` is capped at `fixedTimeStep`.
5. Finally, `writeTransforms()` is called, using the remaining `accumulator` to calculate the interpolation factor (`alpha`).

### Single Fixed Step (stepOnce)
1. `flush()` is called to process all pending body and collider additions/modifications.
2. All `stepListeners` are executed with `fixedTimeStep`.
3. Kinematic bodies are updated in the backend world using `world.setKinematicTarget()`.
4. `world.step(this.fixedTimeStep)` advances the simulation.
5. Dynamic bodies are updated by copying their previous state (`_prevPosition`, `_prevRotation`) before calling `world.getBodyPose()`.
6. `dispatchEvents()` is called to notify listeners.
7. `writeTransforms(1)` is called to apply the final, non-interpolated poses.

### Body/Collider Registration (flush)
1. `flush()` iterates over `pendingBodies`, calling `createBody()` for each.
2. It then groups `pendingColliders` by their associated body handle.
3. For each group, it calls `createCollider()`, passing the associated body and a calculated shared mass.

### Raycasting
1. `raycast()` filters colliders based on the `ignore` entity if provided.
2. It calls `this.world.raycast()` with the provided parameters.
3. If a hit occurs, it retrieves the corresponding `ColliderBehaviour` from `this.colliders` map and returns a `RaycastHit`.

## Changing it
### Adjusting Physics Step Rate
1. Modify `fixedTimeStep` in the `PhysicsWorldOptions` passed to the constructor.
2. Adjust `maxSubSteps` in `PhysicsWorldOptions` if you want to limit how far behind the simulation can fall.
3. If changing `fixedTimeStep`, ensure any dependent systems that rely on the expected step rate are updated.

### Implementing Custom Physics Behavior
1. Create a new `RigidBodyBehaviour` or `ColliderBehaviour` implementation.
2. Ensure the new behaviour correctly interacts with the `_addBody` or `_addCollider` methods when it initializes.
3. If the behaviour requires custom forces or constraints, ensure it interacts with the `PhysicsBackend` methods exposed via `this.backend`.

## Contracts & pitfalls
- Bodies and colliders are created at the start of the next step (or by `flush`), so entity transforms must be set *before* the next call to `step()`.
- `_addBody` and `_addCollider` only queue changes; they do not immediately apply them to the backend world.
- `stepOnce()` assumes that if a body is Kinematic, its transform is already correctly set on the entity/behaviour before the step.
- `writeTransforms` uses interpolation (`alpha`) to smooth motion between steps; if `interpolate` is false, `alpha` is always 1.
- `PhysicsWorld.main` is a static singleton; ensure proper cleanup in `destroy()` if you are managing multiple worlds.

## Configuration
No configuration.
