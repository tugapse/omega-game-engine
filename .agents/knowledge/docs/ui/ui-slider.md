# UiSlider (`src/ui/ui-slider.ts`)

This file defines the `UiSlider` control, which allows users to select a numerical value between a defined minimum and maximum range via a draggable interface element.

## Look here to
- How to change the visual appearance (colors, thickness) of the slider track and knob.
- Where to modify the logic for value snapping when a `step` is defined.
- How to implement custom behavior when the slider is dragged or moved via arrow keys.
- How to ensure the slider value respects the `min` and `max` boundaries during updates.

## Not here
- The definition of the `Color` structure: see [core/color.md](/core/color.md).
- The base implementation of UI controls and events: see [ui/ui-control.md](/ui/ui-control.md) and [ui/ui-event.md](/ui/ui-event.md).
- The structure of the UI node context: see [ui/ui-node.md](/ui/ui-node.md).

## How it works
### Setting the value
1. A value is passed to `set(value: number)`.
2. The function determines the effective range (`low`, `high`) from `min` and `max`.
3. If `step > 0`, the input `value` is rounded to the nearest multiple of `step` within the range. Otherwise, the input value is used directly.
4. The resulting value `v` is clamped between `low` and `high`.
5. If `v` differs from `this.value`, `this.value` is updated, and `onChange.emit(v)` and `this.tell('onUiChange', v)` are called.

### Handling Pointer Input
1. If `pointerDown` or `pointerMove` events occur, the private `drag` method is called.
2. `drag` calculates the normalized position of the click/move event relative to the slider's drawable area (`room`).
3. `drag` calls `this.set()` using the calculated value derived from the position.

### Painting the control
1. `paint` calculates the position (`x`) of the fill based on the normalized `part` of the value.
2. It draws the background track using `trackColor`.
3. It draws the filled portion of the track using `fillColor`.
4. It draws the draggable knob using `knobColor` at the calculated position.

## Changing it
### Adjusting the value snapping behavior
1. Modify the logic inside `set(value: number)` to alter how `v` is calculated when `this.step > 0`.
2. If the step logic is changed, ensure the `onChange` event still emits the expected numerical value.

### Changing the default visual appearance
1. Modify the `trackColor`, `fillColor`, or `knobColor` properties to use different `Color` instances from [core/color.md](/core/color.md).
2. Adjust the `thickness` property to change the track's visual height.

## Contracts & pitfalls
- The `set(value: number)` method enforces that the final value is strictly clamped between `min` and `max`.
- The `part` getter assumes `max !== min`; if they are equal, it returns 0.
- The `drag` method relies on `room > 0` to calculate a valid position; if `room` is zero or negative, no value change occurs.
- The `onChange` event must be listened to by external components that rely on the updated value.

## Configuration
No configuration.
