# EchoFilter (`src/audio/filters/echo-filter.ts`)

This file implements the `EchoFilter`, an audio effect that repeats the input sound with decreasing volume, utilizing delay and feedback mechanisms.

## Look here to
- How do I adjust the time between echoes in `EchoFilter`?
- Where is the maximum delay time (`MAX_TIME`) defined for the echo effect?
- How can I control the decay rate (feedback) of the echoes in `EchoFilter`?
- What determines the total tail length of the echo effect?

## Not here
- The base audio context creation and node management is handled by `AudioFilter` and `MixNodes` ([./audio-filter.md](/src/audio/filters/audio-filter.md), [./mix.md](/src/audio/filters/mix.md)).
- The specific implementation of the `glide` function used for parameter smoothing is external to this file.

## How it works
### Building the Echo Filter Graph
1. `EchoFilter.instanciate()` creates an instance of `EchoFilter`.
2. `build(ctx)` is called, which uses `FilterMix.create(ctx)` to get base nodes.
3. A `ctx.createDelay(MAX_TIME)` node is created, along with a `ctx.createGain()` for feedback.
4. The graph is wired: `nodes.input` connects to `delay`.
5. `delay` connects to `feedback`.
6. `feedback` connects back to `delay` (creating the echo loop).
7. `delay` connects to `nodes.wet` (outputting the echoes).
8. The resulting nodes, including `delay` and `feedback`, are returned.

### Applying Filter Parameters
1. `apply(nodes)` is called, receiving the constructed nodes.
2. `FilterMix.gains(this.mix)` calculates the dry/wet gain levels based on `this.mix`.
3. `this.glide` is used to smoothly transition the dry gain (`dry.gain`) and wet gain (`wet.gain`) based on `this.mix`.
4. `this.glide` is used to set the delay time (`delay.delayTime`) based on `this.time`, clamped between 0.01 and `MAX_TIME`.
5. `this.glide` is used to set the feedback gain (`feedback.gain`) based on the calculated `this.loss`.

## Changing it
### Adjusting Echo Decay Rate
1. Modify the `feedback` property on the `EchoFilter` instance to change the feedback level (0 to 0.95).
2. The `loss` getter will automatically recalculate the effective feedback, clamped between 0 and 0.95.
3. The `apply` method uses `this.loss` to set `feedback.gain`.

### Changing Echo Timing
1. Modify the `time` property on the `EchoFilter` instance to change the time between repeats.
2. The `apply` method uses `this.time` to set `delay.delayTime`, ensuring it stays within the bounds of 0.01 and `MAX_TIME`.

## Contracts & pitfalls
- The `feedback` property must remain between 0 and 0.95, as the `loss` getter enforces this boundary for the feedback gain.
- The `time` parameter must result in a delay time between 0.01 and `MAX_TIME` when applied.
- The `tail` calculation relies on `this.loss` being greater than 0.01 to avoid division by zero when calculating repeats.
- The `apply` method assumes the input `nodes` object conforms to the structure provided by `FilterMix.create` and includes `delay` and `feedback` nodes.

## Configuration
No configuration.
