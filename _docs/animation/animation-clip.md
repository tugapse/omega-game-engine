## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **AnimationClip** | [src/animation/animation-clip.ts](/src/animation/animation-clip.ts) |

This component defines the core data structures and logic necessary for representing and sampling skeletal animation data, typically derived from formats like glTF. It manages collections of animation channels, where each channel dictates how a specific property (translation, rotation, or scale) of a target bone changes over time. The primary responsibility is to provide a mechanism to calculate the interpolated value of an animated property at any given time point within the clip's duration.

This code serves as a critical data model and utility layer within the animation subsystem. It interfaces with the broader engine by providing the means to drive skeletal transformations, relying on mathematical utilities like those from `gl-matrix` for quaternion operations. It is fundamental to the runtime execution of character movement and posing, coordinating the data defined in `AnimationChannel` instances.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `AnimationInterpolation` | Type | Defines the interpolation method used for keyframes: 'STEP', 'LINEAR', or 'CUBICSPLINE'. |
| `AnimatedProperty` | Type | Enumerates the properties that can be animated: 'translation', 'rotation', or 'scale'. |
| `AnimationChannel` | Interface | Defines a single animated track, specifying the target bone, property, time points, value data, and interpolation method. |
| `AnimationClip` | Class | Holds the collection of `AnimationChannel`s and provides methods to calculate the total duration of the clip. |
| `componentCount` | Function | Returns the number of components (3 for translation/scale, 4 for rotation) associated with a given `AnimatedProperty`. |
| `findKey` | Function | Performs a binary search on the `times` array to find the index of the keyframe immediately preceding or at the given time `t`. |
| `sampleChannel` | Function | Calculates the interpolated value of a single `AnimationChannel` at time `t`, returning the resulting values in `out` and the key index for hint tracking. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The system relies on `findKey` to locate the correct keyframe interval. For 'LINEAR' interpolation, it performs linear interpolation (LERP) between the two adjacent keyframe values. For 'CUBICSPLINE', it implements Hermite spline interpolation using the provided in-tangent and out-tangent data derived from the glTF structure. For quaternion rotation, it utilizes `quat.slerp` for spherical linear interpolation.
- **Side Effects:** None. The functions operate purely on input arrays and objects, writing results to an output buffer (`out`).
- **Error Handling:** `findKey` handles edge cases where time `t` is outside the defined range of keyframes. `sampleChannel` handles division by zero when calculating the interpolation factor `s` if the time interval `dt` is zero.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** None