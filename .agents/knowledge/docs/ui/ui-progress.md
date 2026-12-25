# UiProgress (`src/ui/ui-progress.ts`)

This file defines the `UiProgress` class, which renders a visual bar element to represent a quantifiable value, such as loading status or ammunition remaining.

## Look here to
- change the visual appearance (colors, radius, inset) of the progress bar
- modify how the progress bar animates towards a new value
- adjust the direction from which the progress bar grows ('left', 'right', 'top', 'bottom')
- find the component responsible for rendering a value-based bar in the UI
- understand how the `part` value is clamped between 0 and 1

## Not here
- The definition of colors used by the bar: handled by [core/color.md](/core/color.md).
- The base class structure: inherited from `UiElement`.
- The structure of the UI node context: handled by `UiNode`.

## How it works
### Calculating the displayed progress
1. The `part` getter calculates the normalized progress (0 to 1) by clamping `this.value / this.max`.
2. The `update` method checks if animation is active (`this._shown < 0` or `this.smooth <= 0`).
3. If animation is active, `this._shown` is smoothly interpolated towards `this.part` using an exponential decay formula based on `elapsed` and `this.smooth`.
4. If the difference between `this._shown` and `this.part` is negligible, `this._shown` is snapped to `this.part`.

### Rendering the progress bar
1. The `paint` method first checks if the scene is running and if `this._shown` is valid to determine the active progress value (`part` or `this._shown`).
2. It draws the background track using `painter.box` with `this.trackColor`.
3. It calculates the effective width (`fw`) and height (`fh`) based on the bar's direction (`this.from`).
4. It draws the filled portion using `painter.box` with `this.fillColor`, positioning it according to `this.from` and applying radius adjustments.

## Changing it
### Adjusting animation speed
1. Modify the `smooth` property in `UiProgress`.
2. If the animation logic needs to be bypassed entirely, set `smooth` to 0.
3. Ensure that any systems reading `this.smooth` are aware of its time-based nature.

### Changing bar direction
1. Modify the `from` property in `UiProgress` to `'left'`, `'right'`, `'top'`, or `'bottom'`.
2. Verify that the `paint` method correctly calculates the `x` and `y` coordinates based on the new direction.

## Contracts & pitfalls
- The `part` getter enforces that the displayed value is always clamped between 0 and 1, even if `this.value` or `this.max` are outside this range.
- The `update` method relies on `elapsed` being a positive value to drive the smoothing calculation.
- The `paint` method relies on `this.parent.scene?.isRunning` to determine if the animation should be active; if `this.parent` or `scene` is missing, the bar will display the instantaneous `this.part`.
- The `savedFields` list dictates which properties are persisted; changing this list requires ensuring all necessary properties are handled by the persistence layer.

## Configuration
No configuration.
