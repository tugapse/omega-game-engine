# ParticleSettings (`src/particles/particle-settings.ts`)

This file defines the complete data structures and default configurations for a particle system, encompassing emission, shape, forces, and visual effects over time.

## Look here to
- Define the default parameters for a new particle system instance.
- Determine the physical constraints (gravity, drag, collision) applied to particles.
- Change how particle properties like size or color evolve over the particle's lifespan.
- Specify the geometry (shape, radius, angle) from which particles are emitted.
- Configure particle spawning behavior, including constant emission or timed bursts.

## Not here
- The definition of the `Color` type: see [core/color.md](/core/color.md).
- The implementation details of `ParticleValue` or `ParticleValues`: these are imported from `./particle-value`.
- The logic for how particles interact with scene colliders: this is handled by the `ParticleCollisionSettings` structure.

## How it works
### Creating Default Settings
1. Call `ParticleDefaults.settings()` to retrieve a complete, initialized `ParticleSettings` object using hardcoded defaults.
2. Alternatively, call `ParticleDefaults.subEmitter(entity)` to generate a specific `ParticleSubEmitter` structure for use within the main settings.

### Particle Lifecycle Flow
1. The system starts with a defined `duration` and `delay`.
2. Particles are generated based on `emission` settings (rate or `bursts`).
3. Upon birth, particles are initialized with values from `start` and are placed in the specified `space` (`Local` or `World`).
4. Throughout their life, particle properties (size, color) are modified according to `sizeOverLife` and `colorOverLife`.
5. Forces (`gravity`, `push`, `drag`) are continuously applied to modify particle velocity.
6. If collision is enabled, particles interact with the defined `ground` type, potentially bouncing or wearing down.
7. If a particle reaches a defined `ParticleMoment` (e.g., `Death`), it may trigger `subEmitters` to spawn new particles.

## Changing it
### Modifying Default Fountain Behavior
1. Modify the `ParticleDefaults.settings()` return object.
2. Change `duration` or `loop` to alter the system's runtime behavior.
3. Adjust `start.speed` or `start.size` to change the initial velocity or size of emitted particles.
4. Update `shape.type` and `shape.radius` to change the emission geometry.

### Enabling Size Over Life Scaling
1. Set `sizeOverLife.enabled` to `true` within `ParticleSettings`.
2. Define the desired scaling curve in `sizeOverLife.size` using `ParticleValues.curve()`.
3. Ensure `start.size` provides a baseline value for the scaling to operate upon.

## Contracts & pitfalls
- `ParticleSpace.Local` means particle movement is relative to the entity; changes to entity transform will affect particle position.
- `ParticleShapeType` defines the emission geometry; ensure `radius`, `angle`, `width`, `height`, and `depth` are set appropriately for the chosen `type`.
- `ParticleCollisionSettings.rays` dictates the lookahead for collision detection; a low value may miss fast-moving particles.
- `ParticleColorOverLife.gradient` expects values compatible with `ColorGradient` reading, which is an external contract.
- `ParticleSubEmitter.entity` must reference an existing entity name within the scene hierarchy.

## Configuration
No configuration.
