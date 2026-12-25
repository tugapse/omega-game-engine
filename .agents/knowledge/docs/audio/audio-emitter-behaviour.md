# AudioEmitterBehaviour (`src/audio/audio-emitter-behaviour.ts`)

This file implements the `AudioEmitterBehaviour`, which controls the spatial and playback properties of sound sources attached to an entity within the scene.

## Look here to
- How to change the default sound bus used by the emitter.
- Where to modify the logic for cycling through available sound clips when `play()` is called without a specific name.
- How to configure spatial audio properties like `minDistance` or `rolloff`.
- Where to hook into the sound lifecycle using `onEnded`.
- How to serialize or deserialize the emitter's sound clips and filters.

## Not here
- The core definition of an entity behaviour: see [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The definition of `AudioBus` or `SceneAudio`: see [audio/audio-engine.md](/audio/audio-engine.md).
- The structure of serialized data: see [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.md).

## How it works
### Initializing the Emitter
1. `initialize()` calls `this.audio?._addEmitter(this)` to register the emitter with the scene's audio system.
2. `destroy()` calls `this.audio?._removeEmitter(this)` to unregister the emitter upon destruction.

### Playing a Sound by Name or URI
1. `play(clip?: string, options: PlayOptions = {})` is called.
2. If `clip` is undefined, `pickClip()` is called to select a random clip, ensuring it is not the same as `lastClip` if multiple clips exist.
3. If `clip` is provided, `findClip(clip)` attempts to resolve it either by name or by treating the input as a URI.
4. If a URI is found, `this.start()` is called to initiate playback via `SceneAudio`.

### Playing a Buffer
1. `playBuffer(buffer: AudioBuffer, options: PlayOptions = {})` is called.
2. It directly calls `this.start()` using the provided `buffer` as the source.

### Connecting a Custom Audio Node
1. `connectSource(node: AudioNode, options: PlayOptions = {})` is called.
2. It uses `this.audio?._play(this, { node }, options)` to inject a custom Web Audio node into the playback system.

### Stopping All Sounds
1. `stop(fade = 0)` iterates over all voices returned by `this.audio?._voicesOf(this)` and calls `voice.stop(fade)` on each.

### Sound Playback Flow (`start` method)
1. Checks if looping is requested (`options.loop ?? this.loop`). If so, it stops any existing looping voice.
2. Calculates the final pitch by multiplying the requested pitch by a randomized factor based on `this.pitchVariation`.
3. Calls `audio._play(this, source, { ...options, pitch, onEnded: ... })` to start playback.
4. The `onEnded` callback is set up to execute the user-provided `options.onEnded` and then call `this.onEnded?.(voice)` if it exists.

## Changing it
### Modifying Clip Selection Logic
1. Modify `pickClip()` to change how `lastClip` is used or how the random index is calculated.
2. If the logic needs to be more complex than simple random selection, the selection logic must be moved out of `pickClip()` and into the caller, potentially requiring changes to `play()`.

### Changing Default Spatial Behavior
1. Adjust the values of `minDistance`, `maxDistance`, `rolloff`, or the cone parameters (`coneInner`, `coneOuter`, `coneVolume`) directly on the `AudioEmitterBehaviour` instance.
2. If the default behavior needs to be conditional (e.g., based on entity type), logic must be added to `initialize()` or `fromJson()`.

### Customizing Serialization/Deserialization
1. To change how `clips` are saved, modify the mapping inside `override toJsonObject()`.
2. To change how `filters` are reconstructed, modify the logic within `override fromJson()` (specifically how `AudioFilters.listFromJson(filters)` is used).

## Contracts & pitfalls
- The `play()` method relies on `SceneAudio.of(this.parent?.scene)` to successfully retrieve the audio engine; if `this.parent` or `this.parent.scene` is null, `play()` returns `null`.
- The `pickClip()` method ensures that if `count > 1`, the next clip chosen is different from `lastClip`, but this is a probabilistic guarantee, not absolute.
- `onEnded` callbacks are executed *after* the voice has finished playing, and the voice object is passed to the callback.
- The `findClip` method issues a `console.warn` if a clip name cannot be resolved; this warning is logged to the console and does not halt execution.

## Configuration
No configuration.
