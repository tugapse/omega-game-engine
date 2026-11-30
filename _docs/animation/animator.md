## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Animator** | [src/animation/animator.ts](/src/animation/animator.ts) |

The `Animator` class is responsible for managing and playing back skeletal animation clips associated with a model entity. It handles the complex process of loading animation data from URIs, tracking the playback state (time, weight, looping), and applying the resulting bone transformations to the entity's hierarchy. It supports features like crossfading between clips and keeping the character in place during movement.

This component acts as a specialized `EntityBehaviour`, integrating animation logic into the entity lifecycle. It relies on [Resources](/core/resources/resources.md) to load model data, [Transform](/core/transform.md) to manipulate bone poses, and utilizes [AnimationClip](/animation/animation-clip.md) for the actual animation data. It exposes events via [AnimationEvent](/animation/animator.ts.md) for external synchronization.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `AnimationEvent<T>` | Class | A minimal typed event system allowing subscribers to listen for emitted values. |
| `PlayState` | Interface | Defines the runtime state required for a single playing animation clip, including targets and timing information. |
| `Animator` | Class | Manages the loading, playback, and application of animation clips for an entity. |
| `Animator.clipUris` | Property | An array of URIs pointing to animation clips available for playback. |
| `Animator.defaultClip` | Property | The name or index of the clip to play automatically upon initialization. |
| `Animator.playOnStart` | Property | Boolean flag determining if the default clip should start automatically. |
| `Animator.speed` | Property | Controls the playback rate (1.0 is normal, negative reverses playback). |
| `Animator.loop` | Property | Determines if the animation should repeat indefinitely. |
| `Animator.playInEditor` | Property | Enables animation updates even when the main simulation loop is paused. |
| `Animator.inPlace` | Property | If true, the root bone's horizontal position is fixed to the first frame's value. |
| `Animator.onFinished` | Property | An `AnimationEvent` fired when a non-looping clip reaches its end. |
| `Animator.onLoop` | Property | An `AnimationEvent` fired every time a looping clip completes a cycle. |
| `Animator.clipList` | Getter | Returns a read-only array of all loaded `AnimationClip`s. |
| `Animator.currentClip` | Getter | Returns the currently active `AnimationClip` being played. |
| `Animator.time` | Getter/Setter | Gets or sets the current playback time in seconds of the active clip. |
| `Animator.whenLoaded` | Method | Returns a Promise that resolves when all animation clips have finished loading. |
| `Animator.initialize` | Method | Overrides the base initialization to load clips and set up editor state. |
| `Animator.addClip` | Method | Adds a new `AnimationClip` to the animator's runtime collection. |
| `Animator.getClip` | Method | Retrieves an `AnimationClip` either by name or by index. |
| `Animator.play` | Method | Starts playing a specified clip, immediately cutting any previous animation. |
| `Animator.crossFade` | Method | Initiates a transition between the current clip and a new clip over a specified duration. |
| `Animator.stop` | Method | Halts all animation playback, leaving bones in their current pose. |
| `Animator.isPlaying` | Method | Checks if any animation is currently playing, optionally filtering by clip name. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `Animator` manages two primary states: `current` and `previous` for crossfading. Time advancement (`advance`) iterates over both states, stepping them forward based on elapsed time and speed. The `apply` method samples channels from both clips, blending the results using `mix` (linear interpolation for translation/scale, SLERP for rotation) based on the crossfade weight. Bone targets are resolved by first collecting all entity transforms (`collectBones`) and then mapping channel names to these transforms.
- **Side Effects:** Mutates the local transforms of `Transform` objects associated with bones in the entity hierarchy by calling `bone.setLocalPosition`, `bone.setLocalScale`, or `bone.setLocalRotationQuat`. It also emits events via `AnimationEvent` instances.
- **Error Handling:** Catches errors during clip loading in `loadClips` by logging them to the console and setting the `loading` promise to reject/catch. It uses `console.warn` for missing clips or invalid URI formats.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [EntityBehaviour](/core/entity-behaviour.md), [Resources](/core/resources/resources.md), [Transform](/core/transform.md), [model-data](/core/model/model-data.md), [JsonSerializedData](/interfaces/json-serialized-data.md), [animation-clip](/animation/animation-clip.md)