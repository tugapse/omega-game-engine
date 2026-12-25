# WaterWaves (`src/water/water-waves.ts`)

This file calculates and stores the parameters for CPU-based water waves, providing methods to set wave characteristics and query the resulting surface height at specific world coordinates.

## Look here to
- How do I adjust the number of waves summed together?
- Where is the constant for gravity used in wave calculations?
- How can I change the wave characteristics (height, length, direction) for a specific time?
- What is the relationship between `waveLength` and the shortest wave length calculation?
- How is the surface height calculated for a given (x, z) point?

## Not here
- Shader implementation details: The GLSL equivalent is referenced in the file header but not implemented here.
- Detailed wave components: The specific parameters for each wave are defined in the `PARTS` constant array.

## How it works
### Setting Wave Parameters
1. Call `WaterWaves.set(settings, time)` on an instance.
2. Calculate `heading` from `settings.waveDirection` (converting degrees to radians).
3. Calculate `this.crest` based on `settings.choppiness`.
4. Iterate over `PARTS` (4 times):
    a. Calculate wave number `k` using `settings.waveLength` and the part's length.
    b. Calculate `angle` incorporating `heading` and the part's turn offset.
    c. Calculate `turn` based on gravity, `k`, `settings.waveSpeed`, and `time`, applying modulo $2\pi$.
    d. Store the wave parameters ($\cos(\text{angle}) \cdot k$, $\sin(\text{angle}) \cdot k$, height, $\text{turn}$) into `this.packed` array at index $i \cdot 4$.

### Querying Surface Height
1. Call `WaterWaves.heightAt(x, z, cell)` on an instance.
2. Initialize `height` to 0.
3. Iterate over `this.packed` array in steps of 4:
    a. Calculate `kept` using `WaterWaves.smoothstep` based on `cell` and wave parameters.
    b. Calculate `s` using sine function involving wave parameters and $(x, z)$.
    c. Add $w[i+2] \cdot \text{kept} \cdot (2 \cdot s^{\text{this.crest}} - 1)$ to `height`.
4. Return `height`.

## Changing it
### Adjusting Wave Count
1. Modify the exported constant `WAVE_COUNT` in `src/water/water-waves.ts`.
2. If changing `WAVE_COUNT`, ensure the `PARTS` array is updated to match the new count, as it defines the wave components.

### Modifying Wave Shape/Speed
1. Update the `PARTS` array in `src/water/water-waves.ts` to change the inherent characteristics of the waves (length, height, turn).
2. If changing the base characteristics, review how `set()` uses these parts to ensure the resulting `packed` array is correct.

## Contracts & pitfalls
- The `set` method relies on `settings.waveLength` being greater than 0.1 to prevent division by zero in wave number calculation.
- The `heightAt` method uses `WaterWaves.smoothstep` which assumes the input `cell` is related to the mesh vertex distance.
- The calculation of `this.crest` is sensitive to `settings.choppiness` being clamped between 0 and 1.
- The wave parameters stored in `this.packed` are intended to match the expectations of the GLSL shader referenced in the file header.

## Configuration
No configuration.
