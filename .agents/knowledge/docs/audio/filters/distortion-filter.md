# DistortionFilter (`src/audio/filters/distortion-filter.ts`)

This file implements the `DistortionFilter`, an audio effect that shapes a waveform to simulate distortion, controlled by an `amount` parameter.

## Look here to
- How to change the distortion curve shape based on the `amount` parameter?
- Where is the logic to create or update the `WaveShaperNode` for distortion?
- What controls the intensity of the distortion effect (the `amount` setting)?
- How is the `DistortionFilter` instantiated for use in an audio graph?

## Not here
- The definition of `AudioFilter` or `AudioFilterNodes` is in `./audio-filter`.
- The underlying audio context creation is handled by `BaseAudioContext`.

## How it works
### Applying Distortion
1. The `apply` method checks if the stored `nodes['amount']` matches the current instance's `this.amount`.
2. If they differ, a new `WaveShaperNode` (the shaper) is created using `nodes['ctx'].createWaveShaper()`.
3. The `shaper.curve` is set by calling `DistortionFilter.curveFor(this.amount)`, which calculates the necessary waveform shape.
4. The input node is disconnected from its previous connections, and the input is connected to the new `shaper`.
5. The `shaper` is connected to the `nodes.output`.
6. The `nodes['shaper']` and `nodes['amount']` are updated to reflect the current state.

### Generating the Distortion Curve
1. The static method `curveFor` calculates the `drive` based on the input `amount`, clamping it between 0 and 1 and scaling it by 40.
2. A `bend` function is defined using `Math.tanh` if `drive > 0`, otherwise it returns the input $x$.
3. A `scale` factor is calculated using `KEPT_LEVEL` and the `bend` function evaluated at `KEPT_LEVEL`.
4. A `Float32Array` of size `CURVE` is populated by applying the `bend` function to normalized values of $x$ and multiplying by the `scale`.

## Changing it
### Adjusting the Distortion Curve Shape
1. Modify the `bend` function inside `DistortionFilter.curveFor` to change how the input $x$ is transformed before scaling.
2. If the curve generation logic is changed, ensure the constants `CURVE` and `KEPT_LEVEL` are appropriate for the new shape.

### Changing Distortion Intensity Mapping
1. Modify the `amount` property initialization or the logic within `DistortionFilter.curveFor` to change how the input `amount` (0 to 1) translates into the `drive` parameter (0 to 40).

## Contracts & pitfalls
- The `apply` method relies on the fact that `WaveShaperNode`'s curve is only set once per node instance; otherwise, a new shaper node is created.
- The `curveFor` method assumes `amount` will be between 0 and 1, as it uses `Math.min(1, Math.max(0, amount))` to clamp the input for `drive`.
- The `build` method initializes the `shaper` property to `null`, which is expected to be overwritten during the first call to `apply`.

## Configuration
No configuration.
