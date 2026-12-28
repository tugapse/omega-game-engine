# ParticleBuffer (`src/particles/particle-buffer.ts`)

This class manages the state data for a collection of simulated particles, storing various physical and visual properties in typed arrays.

## Look here to
- How to add a new particle slot to the buffer while respecting capacity.
- How to remove an existing particle slot, ensuring the last particle fills the gap.
- What data fields are available for a particle (e.g., position, velocity, color).
- How to create a new buffer instance with a specific maximum particle capacity.

## Not here
- Particle rendering logic: This buffer holds the data, but rendering itself is external.
- Collision detection logic: The buffer stores collision plane data, but the detection mechanism is elsewhere.

## How it works
### Initialization
1. The `ParticleBuffer` is instantiated with a `capacity` defining the maximum number of particles it can hold.
2. The constructor initializes an internal array `_all` where each element corresponds to a `Field` (like 'x', 'y', 'z', 'age', etc.) and holds a corresponding `Float32Array` of size `capacity`.

### Adding a Particle
1. The `add()` method checks if `this.count` is less than `this.capacity`.
2. If space is available, it increments `this.count` and returns the index where the new particle data should be written.
3. If full, it returns -1.

### Removing a Particle
1. The `remove(i)` method decrements `this.count` to find the index of the last active particle (`last`).
2. If the index `i` to be removed is not the `last` index, it iterates over every field in `this._all` and copies the data from `field[last]` to `field[i]`, effectively overwriting the removed particle's slot with the last particle's data.

### Resizing the Buffer
1. The `resized(capacity)` method creates a new `ParticleBuffer` instance with the requested `capacity`.
2. It copies the active particle data from the current buffer to the new buffer, respecting the minimum of the current count or the new capacity.
3. The new buffer instance is returned.

## Changing it
### Increasing the number of tracked particle properties
1. Modify the `FIELDS` constant array in `src/particles/particle-buffer.ts` to include the new property name.
2. Ensure the new property name is added to the `Record<Field, Float32Array>` definition if necessary, although the constructor handles dynamic field creation based on `FIELDS`.

### Changing the maximum capacity of a buffer
1. Call `resized(newCapacity)` on an existing `ParticleBuffer` instance.
2. This returns a new `ParticleBuffer` instance that must be used in place of the old one in the calling code.

## Contracts & pitfalls
- The `count` property tracks the number of *currently active* particles, and this must be kept in sync with data written to the arrays.
- When `remove(i)` is called, the particle at the very last active index is moved to position `i`, meaning the particle identity is lost/overwritten.
- The buffer relies on the caller to ensure that data written to the arrays corresponds to the correct particle index returned by `add()`.

## Configuration
No configuration.
