# SpriteClipPlayer (`src/sprites/sprite-clip-player.ts`)

This class manages the state and progression of a single `SpriteClip`, calculating the current frame based on elapsed time and frame rate.

## Look here to
- How to calculate the current frame index (`step`) given the current time and clip properties.
- Where to find the frame ID to render for the current state (`frame`).
- How to advance the clip's time based on a delta time (`advance`).
- How to instantiate a `SpriteClip` object from raw saved data (`readClip`).
- Check the condition for when a non-looping clip has completed (`finished`).

## Not here
- The definition of a `SpriteClip` object itself, which is imported from `./sprite-animator-behaviour`.
- Logic for managing multiple sprite clips or entities that use this player.

## How it works
### Starting the Player
1. Call `start(clip: SpriteClip)`: Sets the internal `clip` to the provided `SpriteClip`, resets `time` to 0, and resets `shown` to -1.
### Advancing Time and Checking Frame Change
1. Call `advance(dt: number)`: If a `clip` exists, `time` is increased by `Math.max(0, dt)`. The new `step` is calculated. If the new `step` differs from `this.shown`, `this.shown` is updated, and `true` is returned; otherwise, `false` is returned.
### Determining Current Frame
1. Access `step`: Calculates the frame index. If no clip or no frames exist, returns -1. Otherwise, it calculates `raw` time based on `time * Math.max(0, clip.fps)` and returns `raw % n` if `clip.loop` is true, or `Math.min(raw, n - 1)` otherwise.
2. Access `frame`: Uses the result of `step`. If `step` is less than 0, returns `null`; otherwise, returns the frame ID from `clip.frames[step]`.
### Checking Completion
1. Access `finished`: Returns `true` if a clip exists, it is not looping (`!clip.loop`), and the calculated time (`Math.floor(this.time * clip.fps)`) is greater than or equal to the last frame index minus one.
### Reading from Data
1. Call `static readClip(data: any)`: Parses input `data` to construct a `SpriteClip`. It defaults `name` to 'Clip', sets `fps` to 10 if missing, and sets `loop` to true unless explicitly `false` in the data.

## Changing it
### Modifying Frame Advancement Logic
1. Change the calculation within `advance(dt: number)` to alter how `this.time` is updated or how the frame change is detected.
2. If the frame change detection logic is altered, ensure the `step` getter correctly reflects the new timing mechanism.
3. Verify that `finished` still correctly determines the end state based on the new timing.
### Altering Data Parsing Defaults
1. Modify `static readClip(data: any)` to change the default `fps` or `loop` behavior when parsing saved data.
2. If changing defaults, ensure the fallback values (`10` or `true`) are appropriate for the new expected data structure.

## Contracts & pitfalls
- The `step` calculation relies on `clip.fps` being non-negative; `advance` ensures `dt` is non-negative, but the clip's FPS must be handled correctly by `Math.max(0, clip.fps)` in `step`.
- `frame` relies on `step` being calculated correctly; if `step` is -1, `frame` correctly returns `null`.
- `finished` relies on the frame count (`clip.frames.length - 1`) being accurate for non-looping clips.
- `readClip` assumes that if `data.frames` is present, it is an array, otherwise it defaults to `[0]`.

## Configuration
No configuration.
