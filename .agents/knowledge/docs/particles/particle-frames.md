# ParticleSheet (`src/particles/particle-frames.ts`)

This file provides static methods for calculating the total number of frames in a particle sheet and determining the specific frame index based on particle age and lifecycle parameters.

## Look here to
- change how the total number of frames is calculated from `ParticleFrames`
- modify the frame selection logic when `ParticleFramePlay` is set to `Chance`
- adjust the frame index calculation when `ParticleFramePlay` is set to `Rate`
- implement a different frame selection logic for the cyclical playback mode

## Not here
- ParticleFramePlay enumeration definitions: defined in [particles/particle-settings.md](/src/particles/particle-settings.md).
- The `ParticleFrames` structure itself: defined in [particles/particle-settings.md](/src/particles/particle-settings.md).

## How it works
### Calculating total frames
1. Call `ParticleSheet.count(f)` with a `ParticleFrames` object `f`.
2. Calculate the total count as the product of the maximum of `f.columns` (floored) and 1, and the maximum of `f.rows` (floored) and 1.

### Determining frame index based on playback mode
1. Call `ParticleSheet.frame(f, count, age, part, pick)` with the necessary parameters.
2. If `count` is less than 2, return 0 immediately.
3. If `f.play` is `ParticleFramePlay.Chance`, return the minimum of `Math.floor(pick * count)` and `count - 1`.
4. If `f.play` is `ParticleFramePlay.Rate`, return `Math.max(age * f.rate, 0) % count`.
5. If `f.play` is neither of the above (cyclical mode), calculate `at` as `Math.max(part * f.cycles, 0) * count`.
6. Check if `at` is greater than or equal to `f.cycles * count - 1`; if true, return `count - 1`; otherwise, return `at % count`.

## Changing it
### Changing frame calculation logic
1. Modify the implementation of `ParticleSheet.count(f)` in `src/particles/particle-frames.ts`.
2. Ensure any calling code that relies on the frame count is updated if the calculation changes.

### Altering cyclical frame progression
1. Modify the calculation of `at` within `ParticleSheet.frame` for the non-chance/rate modes in `src/particles/particle-frames.ts`.
2. Verify that the boundary condition check (`at >= f.cycles * count - 1`) correctly reflects the desired end behavior.

## Contracts & pitfalls
- The `count` method assumes `f.columns` and `f.rows` are numeric values that can be safely floored.
- The frame selection logic relies on `f.play` being one of the defined `ParticleFramePlay` enum members.
- In the cyclical mode, the last frame shown is always `count - 1`, and the sequence does not wrap from the last frame back to the first.

## Configuration
No configuration.
