# UiAppear (`src/ui/ui-appear.ts`)

This class defines the visual behavior for an element appearing on screen, controlling its fade, slide, and scaling animation over a set duration.

## Look here to
- change the default duration or delay of the appearance animation
- modify the initial offset or scale used when an element appears
- alter the easing function applied during the appearance transition
- understand how the animation restarts if the element is hidden and shown again
- adjust the logic determining when the animation should reset its start time

## Not here
- The base class implementation for UI behavior: [ui/ui-behaviour.md](/src/ui/ui-behaviour.md)
- The definition of UI points used for offsets: [ui/ui-rect.md](/src/ui/ui-rect.md)
- The implementation of easing functions or tweening logic: [ui/ui-tween.md](/src/ui/ui-tween.md)

## How it works
### Calculating appearance state
1. The `at(time, frame)` method is called to determine the element's state at a given time and frame.
2. It checks if the animation needs to restart: if `_seen < 0` or if the frame difference (`frame - this._seen`) is greater than 2, `_start` is reset to the current `time`.
3. `_seen` is updated to the current `frame`.
4. The normalized time `t` is calculated: `(time - _start - delay) / duration`, defaulting to 1 if `duration` is 0.
5. If `t >= 1`, the method returns `null`, indicating the animation is complete.
6. The easing function `UiTweens.ease(this.ease, t)` is applied to get `left`.
7. The method returns an object containing calculated `opacity`, `x`, `y`, and `scale` based on `t`, `left`, and instance properties, unless `this.fade` is false, in which case `opacity` is fixed at 1.

## Changing it
### Changing the default appearance timing
1. Modify the `duration` or `delay` properties in `src/ui/ui-appear.ts`.
2. If these changes affect how the animation is triggered or observed, ensure any calling code respects the new timing constraints.

### Changing the initial visual state
1. Adjust the `offset` or `scale` properties in `src/ui/ui-appear.ts`.
2. If the appearance is tied to a specific UI element, verify that the element's initial state matches the expected starting point of the animation.

## Contracts & pitfalls
- The `at` method relies on `frame - this._seen > 2` to trigger a restart; this threshold defines how long an element can be hidden before the animation resets.
- The calculation of `t` assumes that `duration` is positive for smooth animation; if `duration` is 0, `t` is immediately set to 1, causing the animation to resolve instantly.
- The opacity calculation uses `Math.min(1, Math.max(0, t) * 1.5)` when `fade` is true, meaning the opacity can briefly exceed 1 before clamping, which is a specific behavior to note.

## Configuration
No configuration.
