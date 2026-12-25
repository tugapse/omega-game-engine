# SpatialAudio (`src/audio/spatial.ts`)

This file contains pure mathematical functions and the `SpatialAudio` class responsible for calculating how sound volume and direction are affected by distance and angular position in a 3D space.

## Look here to
- How to calculate the volume attenuation based on distance and rolloff type (`distanceGain`).
- What the relationship is between the emitter's position, listener's pose, and the resulting sound position in listener space (`toListenerSpace`).
- How to combine distance and cone effects to get the final `SpatialMix` for a sound source.
- What the `SpatialSettings` parameters control for 3D sound simulation (e.g., `minDistance`, `cone`).

## Not here
- The definition of how the `Smooth` utility functions operate ([core/smooth.md]).
- The structure of the listener's orientation data ([ListenerPose]).
- The specific implementation details of the Web Audio axes used in `SpatialMix`.

## How it works
### Calculating Distance Gain
1. Call `SpatialAudio.distanceGain` with the distance, `minDistance`, `maxDistance`, and `rolloff`.
2. If `rolloff` is `'none'`, return 1 immediately.
3. If distance is less than or equal to `minDistance`, return 1.
4. If distance is greater than or equal to `maxDistance`, return 0.
5. If `rolloff` is `'linear'`, calculate gain as $1 - (\text{distance} - \text{min}) / (\text{maxDistance} - \text{min})$.
6. Otherwise (natural rolloff), calculate gain using the formula involving `min` and `end`.

### Calculating Cone Gain
1. Call `SpatialAudio.coneGain` with the angle, `inner`, `outer`, and `outside` volume.
2. Determine `from` and `to` based on `inner` and `outer` angles.
3. If `angle` is less than or equal to `from`, return 1.
4. If `angle` is greater than or equal to `to`, return `outside`.
5. Otherwise, return a linearly interpolated value between 1 and `outside`.

### Calculating Listener Space Position
1. Call `SpatialAudio.toListenerSpace` with the offset, listener's `forward`, and `up` vectors.
2. Calculate the `right` vector using the cross product of `forward` and `up`.
3. Return the dot products of the `offset` with `right`, `up`, and $-\text{forward}$.

### Mixing Sound Properties
1. Calculate the offset vector between the emitter's `position` and the listener's `position`.
2. Calculate the distance using `Math.hypot` on the offset components.
3. Clamp the `spatial` setting using `Smooth.clamp01`.
4. Calculate the base `gain` using `SpatialAudio.distanceGain`.
5. If `settings.cone` is true and distance is non-zero, calculate the angle between the offset and the direction vector, and multiply the `gain` by the result of `SpatialAudio.coneGain`.
6. Calculate `near` based on distance relative to `minDistance * 0.5`.
7. Return the `SpatialMix` object, calculating `panned`, `direct`, and `send` based on `spatial`, `near`, and `gain`.
8. Determine the `position` in listener space using `SpatialAudio.toListenerSpace` or return `[0, 0, -1]` if distance is near zero.

## Changing it
### Adjusting Distance Rolloff Behavior
1. Modify the logic inside `SpatialAudio.distanceGain` to change the mathematical curve used for attenuation.
2. Ensure any dependent systems consuming `SpatialMix` are aware of the new attenuation profile.

### Modifying Cone Angle Interpolation
1. Change the interpolation logic within `SpatialAudio.coneGain` to alter how volume transitions between the inner and outer cone angles.
2. Verify that the `cone` boolean in `SpatialSettings` correctly triggers this calculation.

## Contracts & pitfalls
- `SpatialAudio.distanceGain` assumes `minDistance` is at least $10^{-3}$ to prevent division by zero in the natural rolloff calculation.
- The calculation of the angle in `SpatialAudio.mix` uses `Math.min(1, Math.max(-1, cos))` to clamp the cosine input to `Math.acos`, preventing domain errors due to floating-point inaccuracies.
- The `position` returned in `SpatialMix` defaults to `[0, 0, -1]` if the distance is effectively zero, which is a hardcoded fallback.
- The `SpatialMix` calculation for `direct` and `send` relies on the relationship $1 - \text{spatial} + \text{spatial} \times (1 - \text{near}) \times \text{gain}$ for the direct path.

## Configuration
No configuration.
