# AnimationClipFile (`src/animation/tracks/animation-clip-file.ts`)

This file defines the structure for animation data read from `.anim` files, handles serialization/deserialization, and converts the raw data into an in-memory `AnimationClip` object.

## Look here to
- How to read or write the structure of an `.anim` file.
- What the expected structure of `AnimationClipData` is when loading from disk.
- How to convert raw `AnimationClipData` into an active `AnimationClip` instance.
- How to handle missing or malformed fields during file loading via `normalize`.

## Not here
- The definition of `AnimationClip` itself, which is imported from [animation/tracks/animation-clip.md](/animation/tracks/animation-clip.md).
- The definition of `AnimationKey`, `AnimationTrack`, or `TrackValue`, which are imported from [animation/tracks/animation-track.md](/animation/tracks/animation-track.md).
- The specific easing functions used, which are referenced via `TrackSampler` in [animation/tracks/track-sampler.md](/animation/tracks/track-sampler.md).

## How it works
### Reading an animation file
1. Call `AnimationClipFile.read(text)` with the file content string.
2. `JSON.parse(text)` converts the string into a JavaScript object.
3. The file is validated: it must have `format` equal to `AnimationClipFile.FORMAT` and `version` must not exceed `AnimationClipFile.VERSION`.
4. If validation passes, `AnimationClipFile.normalize(file.data)` is called to ensure all fields conform to expected types and defaults.

### Normalizing animation data
1. `AnimationClipFile.normalize(data)` starts by creating a base `AnimationClipData` using `AnimationClipFile.empty()` if `data.name` is missing.
2. It calculates `duration` and `fps` using a helper function `positive` to ensure they are finite and greater than zero, falling back to the base values if invalid.
3. It processes `data.tracks`: it iterates over the tracks, calling `AnimationClipFile.track` for each, and filters out any results that return `null`.

### Creating an AnimationClip
1. Call `AnimationClipFile.toClip(data)` with the validated `AnimationClipData`.
2. This method instantiates and returns a new `AnimationClip` using the provided name, empty arrays for other properties, and the data's duration, tracks, and loop status.

## Changing it
### Modifying file format version
1. Update `AnimationClipFile.VERSION` to the new version number.
2. Update `AnimationClipFile.FORMAT` if the file extension changes.
3. Update `AnimationClipFile.read` to handle parsing logic for the new version, potentially adding checks for `file.version === new_version`.

### Changing default values on load
1. Modify `AnimationClipFile.empty(name)` to change the default `duration`, `fps`, or `loop` state.
2. Alternatively, modify the `positive` helper function within `AnimationClipFile.normalize` to change the fallback values for `duration` or `fps`.

## Contracts & pitfalls
- Input text to `AnimationClipFile.read` must be valid JSON matching the expected structure.
- The file's `version` must be less than or equal to `AnimationClipFile.VERSION`, or an error is thrown.
- `AnimationClipFile.track` requires `track.component` and `track.property` to be non-empty strings; otherwise, the track is discarded (`null` returned).
- Time values in `track.keys` must be finite and non-negative to be included in the final track.
- The `normalize` method assumes that if `data.loop` is present, it is a boolean; otherwise, it defaults to `false`.

## Configuration
No configuration.
