# FilterMix (`src/audio/filters/mix.ts`)

This file provides the `MixNodes` interface and the `FilterMix` class, which handles splitting an audio signal into dry and wet paths for audio filtering effects.

## Look here to
- How to implement a filter effect that requires both a dry and a wet signal path.
- Where to find the static method to create the necessary input/output gain nodes for mixing.
- How to calculate the correct dry/wet gain values based on a single mix parameter.

## Not here
- The definition of `AudioFilterNodes` beyond its inclusion in `MixNodes` (`./audio-filter`).
- The implementation details of `BaseAudioContext` used in `FilterMix.create`.

## How it works
### Creating the Mix Nodes
1. Call `FilterMix.create(ctx)` providing a `BaseAudioContext`.
2. The method creates four `GainNode` instances: `input`, `output`, `dry`, and `wet`.
3. The `input` node connects to the `dry` node.
4. The `dry` node connects to the `output` node.
5. The `wet` node connects directly to the `output` node.
6. The resulting `MixNodes` object containing these nodes is returned.

### Calculating Dry/Wet Gains
1. Call `FilterMix.gains(mix)` providing a mix value between 0 and 1.
2. The input `mix` is clamped between 0 and 1.
3. An angle is calculated using the clamped mix value: `(clamped_mix * Math.PI) / 2`.
4. The function returns an object containing `dry` gain (`Math.cos(angle)`) and `wet` gain (`Math.sin(angle)`).

## Changing it
### Adjusting the Mix Calculation Curve
1. Modify the calculation within `FilterMix.gains` to change how the input `mix` maps to the trigonometric angle.
2. Ensure the input `mix` is still clamped between 0 and 1 to maintain predictable output gains.

## Contracts & pitfalls
- The `FilterMix.create` method assumes the provided `BaseAudioContext` has the necessary methods to create `GainNode`s.
- `FilterMix.gains` guarantees that the returned `dry` and `wet` gains are derived from a cosine/sine pair based on the input mix, ensuring the sum of squares of gains is related to the mix parameter.

## Configuration
No configuration.
