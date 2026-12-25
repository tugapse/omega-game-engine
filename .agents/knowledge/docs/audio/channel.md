# AudioChannel (`src/audio/channel.ts`)

This file manages the audio pipeline for a single sound source location, handling spatialization, filtering, and routing to output buses and reverb.

## Look here to
- How to change the spatial mixing calculation (`locate`) based on listener position.
- Where to modify the audio node graph construction (`build`) for a new audio effect.
- How to control the lifecycle of the audio nodes (opening and closing/freeing).
- What determines if the channel is considered silent (`silent`).
- How to adjust the gain parameters (`volume`, `panned`, `direct`, `send`) based on calculated spatial mix.

## Not here
- The definition of `AudioBus` or `AudioNode` itself (see `audio/audio-engine.md` for `AudioBus`).
- The specific implementation of spatial mixing logic (see `audio/spatial.md` for `SpatialAudio`).
- The definition of individual audio voices (`AudioVoice` type).
- The configuration of emission settings (`EmissionSettings` type).

## How it works
### Initializing and Locating
1. An `AudioChannel` is instantiated with `EmissionSettings`.
2. `locate(listener: ListenerPose)` is called to calculate the `this.mix` (panned, direct, send levels, and position) using `SpatialAudio.mix`.

### Opening the Channel
1. `open(ctx: BaseAudioContext, outputs: ChannelOutputs)` is called.
2. If `this.nodes` is null, `this.build(ctx, outputs)` is executed to construct the full audio graph (volume, filters, panner, direct, send nodes).
3. The resulting `this.nodes.volume` is returned as the entry point for sound playback.

### Applying Updates
1. `apply(ctx: BaseAudioContext, outputs: ChannelOutputs)` is called periodically.
2. It first checks if any voices are active to reset `quietSince`.
3. If the channel has been quiet long enough (`ctx.currentTime - this.quietSince > nodes.chain.tail + 0.1`), `this.free()` is called to release resources.
4. It checks if `this.nodes.bus` needs updating; if so, it disconnects old connections and calls `this.toBus`.
5. It syncs the filter chain (`nodes.chain.sync`).
6. It updates the gain parameters (`nodes.params.volume.set`, etc.) using the values derived from `this.mix`.
7. It sets the physical position of the panner using `AudioChannel.place`.

### Closing and Freeing
1. `close()` stops all associated voices and calls `this.free()`.
2. `free()` nullifies `this.nodes` and disconnects all associated audio nodes, disposing of the `FilterChain`.

## Changing it
### Adjusting Spatialization Logic
1. Modify the `locate` method to change how `SpatialAudio.mix` is called or how `this.mix` is interpreted.
2. Ensure any changes to `this.mix` are reflected in the `apply` method's parameter setting logic.

### Changing Audio Node Graph Structure
1. Modify the `build` method to insert or remove nodes (e.g., adding a new effect between `chain.output` and `panned`).
2. Update the `ChannelNodes` interface and the `build` implementation to account for the new node.
3. Update `apply` if the new node requires specific parameter updates or routing logic.

## Contracts & pitfalls
- The audio nodes (`nodes`) are only created when `open()` is called and must be managed via `apply()` or `close()`.
- The `apply()` method relies on `ctx.currentTime` for timing checks to determine when to call `free()`.
- The `PANNER_LOSS` constant dictates the relationship between 3D/2D sound matching; changing this affects perceived loudness.
- The `place` static method handles both modern and legacy `PannerNode` implementations, relying on `panner.positionX` existence to determine which setter to use.

## Configuration
No configuration.
