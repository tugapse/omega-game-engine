# ChannelTracks (`src/animation/tracks/channel-tracks.ts`)

This file is responsible for converting raw animation clips from model files into structured `AnimationClipData` tracks suitable for editor manipulation, handling keyframe reduction and entity path mapping.

## Look here to
- How do I convert an `AnimationClip` into `AnimationClipData` for editing?
- Where is the logic for reducing animation keys (e.g., for rotation)?
- How are entity names mapped to internal paths used in the animation tracks?
- What is the process for generating sampled keyframes from a `CUBICSPLINE` channel?

## Not here
- The definition of `Transform` structure: see [core/transform.md](/core/transform.md).
- The definition of `SceneEntity`: see [entities/entity.md](/entities/entity.md).
- The specific implementation of `AnimationSampler`: this is imported from `../animation-sampler`.

## How it works
### Generating AnimationClipData
1. Call `ChannelTracks.of(root, clip, fps)` to start the conversion.
2. `ChannelTracks.paths(root)` is called to build a map of entity names to their absolute paths under `root`.
3. `clip.channels` is iterated over to generate an array of `AnimationTrack` objects.
4. For each channel, `ChannelTracks.paths` retrieves the target path, and `ChannelTracks.keys` samples the channel data at `fps` intervals, generating `AnimationKey` objects.
5. A check is performed: if the property is 'scale' and only one key exists, it is skipped if the value matches the entity's current scale (`ChannelTracks.isAt`).
6. The resulting tracks are collected, and a new `AnimationClipData` object is returned, including the original clip's metadata.

### Keyframe Reduction (for rotation/other properties)
1. `ChannelTracks.reduce(keys, rotation)` is called on the generated keys.
2. If the key count is less than 2 or the first key is 'step', the keys are returned unchanged.
3. The maximum deviation (`limit`) is calculated based on the largest absolute value in the keys.
4. The process iteratively checks spans between keys, finding the point (`worst`) furthest from the line segment connecting the span's endpoints using `ChannelTracks.distance`.
5. The worst point is added to the set of kept indices, and the span is split into two new spans.
6. The process continues until all spans are processed, resulting in the final set of kept keys.

## Changing it
### Adjusting Keyframe Sampling Rate
1. Modify the `fps` argument passed to `ChannelTracks.of`.
2. If the sampling logic needs to change, modify `ChannelTracks.frames` to alter how time points are generated between `from` and `to`.

### Changing Keyframe Reduction Tolerance
1. Modify the `TOLERANCE` constant in `src/animation/tracks/channel-tracks.ts`.
2. If rotation tolerance needs to change independently of other properties, adjust `TOLERANCE.rotation`.

## Contracts & pitfalls
- `ChannelTracks.paths` relies on `TrackBinding.pathTo` and `TrackBinding.entityAt` to correctly map names to paths; failure here results in missing tracks.
- The `alias` function assumes that replacing `:` with `_` is sufficient for all name variations (e.g., FBX vs COLLADA).
- `ChannelTracks.reduce` assumes that if the distance between the first and last key is within the limit, only one key is needed; this might hide subtle animation changes.
- `ChannelTracks.distance` for rotation relies on `quat.fromEuler` and quaternion math; precision issues near zero rotation might affect results.

## Configuration
No configuration.
