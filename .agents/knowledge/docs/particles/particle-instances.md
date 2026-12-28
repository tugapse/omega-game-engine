# ParticleInstances (`src/particles/particle-instances.ts`)

This file manages the transformation and serialization of active particle data into GPU-readable instance buffers for rendering.

## Look here to
- How to write the particle data into the `ParticleBuffer` for rendering.
- What parameters control the visual appearance (scaling, stretching, rotation) of particles.
- How to calculate the bounding sphere for the particle system for culling purposes.
- Where the particle color gradient is calculated from `ParticleSettings`.

## Not here
- The definition of the particle buffer structure itself: `ParticleBuffer` (in `src/particles/particle-buffer.ts`).
- The definition of the particle settings structure: `ParticleSettings` (in `src/particles/particle-settings.ts`).
- The implementation details of the particle sheet frames: `ParticleSheet` (in `src/particles/particle-frames.ts`).

## How it works
### Writing Particle Instances
1. The `write` method is called, taking a `ParticleBuffer` (`b`), `ParticleSettings` (`s`), `ParticleStretch` (`look`), `ahead` time, and an optional drawing `order`.
2. It determines the number of frames (`pictures`) based on `look.images` and `s.frames`.
3. If fading is enabled (`fades`), the color gradient is pre-calculated into `this._colors` using `ColorGradient.table`.
4. It iterates from `p = 0` to `n-1` (the number of particles to write).
5. For each particle, it calculates the age (`age`) and normalized life (`part`).
6. It calculates the world position, incorporating wind velocity (`vx`, `vy`, `vz`).
7. It writes position (x, y, z) and the frame index/sheet data to the output buffer (`out`).
8. Based on `look.images`, it either writes orientation/velocity directly or calls `ParticleInstances.turn` and potentially `ParticleInstances.follow` to calculate orientation.
9. It calculates the size, applying scaling (`scale`) and life-based growth (`grows`).
10. It calculates the color index (`c`) based on `part` and writes the final RGBA values, applying the gradient if fading is enabled.

### Calculating Bounds
1. The static `bounds` method iterates over all particles in the `ParticleBuffer` (`b`).
2. It tracks minimum/maximum coordinates (x0, x1, y0, y1, z0, z1), maximum size, and maximum speed.
3. It sets the center of the resulting `Sphere` (`out.center`) based on the coordinate extremes.
4. It calculates the radius (`out.radius`) by combining the spatial extent, size growth, scaling, and speed, adjusted by the `look.images` flag.

## Changing it
### Modifying how particle orientation is calculated
1. Change the logic inside `ParticleInstances.turn` if the quaternion calculation needs adjustment.
2. If the orientation calculation needs to incorporate velocity, modify `ParticleInstances.follow` and ensure the necessary velocity components are available in the input buffer.
3. If the resulting quaternion needs to be used differently by the shader, check how `FULL_INSTANCES` is consumed in `core/render/instancing.ts`.

### Adjusting particle size scaling based on life
1. Modify the logic within the `write` loop where `size` is calculated: `const size = b.size[i] * (grows ? ParticleValues.at(grows, part, b.chance[i]) : 1);`.
2. If the growth function itself needs changing, modify `ParticleValues.at` or the structure it relies on.

## Contracts & pitfalls
- The `write` method assumes that `ParticleBuffer` (`b`) contains valid, up-to-date position, velocity, life, and size data for all particles up to `b.count`.
- The `write` method relies on `ColorGradient.STEPS` being correctly defined in `./color-gradient` to correctly index the color array `_colors`.
- If `look.images` is true, the buffer expects 8 floats per particle for position/velocity/rotation, otherwise, it expects 4 floats for position/rotation.
- The `bounds` calculation assumes that the maximum speed calculation correctly captures the necessary velocity components for accurate bounding.

## Configuration
No configuration.
