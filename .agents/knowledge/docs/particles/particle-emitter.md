# ParticleEmitter (`src/particles/particle-emitter.ts`)

This class manages the lifecycle and emission rate of particles based on time progression and entity movement, handling bursts and continuous emission.

## Look here to
- How to adjust the particle emission rate based on time or distance moved.
- Where to modify the particle burst logic for a specific emission profile.
- How to control if the particle emission loops or stops after reaching its duration.
- How to influence the overall particle density scaling.

## Not here
- The definition of `ParticleEmission` or `ParticleSettings`: these are imported from `./particle-settings`.
- The specific calculation of particle values based on progress: this is handled by `ParticleValues`.
- The overall engine loop execution: this is managed by `engine.ts`.

## How it works
### Initializing the Emitter
1. The `ParticleEmitter` is constructed with `ParticleSettings` and a random function.
2. The internal `time` is initialized to the negative of the maximum of `_settings.delay` or 0, setting the initial waiting period.

### Advancing the Emitter State (`step`)
1. The `step(seconds, moved)` method is called to advance the state.
2. The new time (`sum`) is calculated, and the emitter's `time` is updated to `to` (which is `sum` unless `sum` is near zero).
3. If `to > 0`, `this.bursts` is called to calculate particles born during the time interval, using `Math.min(to, this.length)` as the upper bound.
4. The accumulated owed particles (`_owed`) and owed particles per metre (`_owedByMetre`) are updated based on `emission.rate` (time-based) and `emission.perMetre` (distance-based), scaled by `density`.
5. If `to` reaches or exceeds `this.length`:
    a. If `loop` is true, `this.time` is wrapped using modulo arithmetic to continue emission. A burst is calculated for the wrapped time.
    b. If `loop` is false, `this.done` is set to true, halting emission.
6. Finally, the accumulated owed counts (`steady` and `byMetre`) are subtracted from `_owed` and `_owedByMetre`, and the total returned count is summed.

### Calculating Bursts (`bursts`)
1. The `bursts` method iterates over every `burst` defined in `emission`.
2. For each burst, it checks if the burst time (`at`) falls within the specified time range (`from` to `to`).
3. If the burst occurs within the range, the particle count is determined using `ParticleValues.at`, scaled by `density`, and added to the total.

## Changing it
### Modifying the Emission Duration and Looping
1. Update `_settings.duration` within `ParticleSettings` to change the total emission time.
2. Change the `loop` flag within `ParticleSettings` to toggle looping behavior in `step`.
3. If looping, adjust the modulo logic in `step` if the wrapping behavior needs alteration.

### Changing the Emission Rate Calculation
1. Modify the logic within `step` where `this._owed` is updated to change how `ParticleValues.at` is used or how `seconds` or `density` are applied.
2. If the rate calculation depends on external factors, ensure those factors are correctly passed into `ParticleSettings`.

## Contracts & pitfalls
- The `step` method relies on `this.time` being correctly managed to represent time progression, especially when looping.
- The calculation of `steady` and `byMetre` uses `Math.floor(value + 1e-6)` to handle floating-point inaccuracies when decrementing owed counts.
- The `progress` getter clamps the time ratio between 0 and 1, which affects how `ParticleValues.at` behaves.
- The `bursts` method assumes that a burst occurring exactly at `from` or `to` should be handled according to the loop/range logic; the current implementation checks for `at < Math.max(from, 0) || at >= to`.

## Configuration
No configuration.
