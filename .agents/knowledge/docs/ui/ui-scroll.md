# UiScroll (`src/ui/ui-scroll.ts`)

This class implements a scrollable container element that allows content to be viewed through it via dragging, mouse wheel, or side bars.

## Look here to
- How to change the friction rate applied during automatic scrolling.
- Where to modify the visual appearance or thickness of the scroll bars (`barSize`, `barColor`).
- How to programmatically force the scroll view to bring a specific content box into sight (`reveal`).
- How to implement custom scrolling behavior by setting a target speed (`throw`).

## Not here
- The definition of the base element class: `UiElement` ([./ui-element.md]).
- The definition of colors used for the bars: `Color` ([../core/color.md]).
- The rendering logic for the scroll bars themselves: `UiPainter` ([./ui-painter.md]).

## How it works
### Automatic Scrolling Flow
1. The `update(elapsed: number)` method is called, receiving the time elapsed since the last frame.
2. It checks if the current speed (`_speed`) is negligible; if so, it exits.
3. It calls `scrollBy(s.x * elapsed, s.y * elapsed)` to attempt to move the offset, respecting the limits.
4. If `scrollBy` returns false (meaning the scroll hit a boundary), it calls `this.throw(0, 0)` to stop movement.
5. The speed components (`s.x`, `s.y`) are then damped by multiplying them by `Math.exp(-FRICTION * elapsed)`.

### Manual Scrolling Flow
1. The `scrollBy(x: number, y: number)` method calculates the new potential offset (`o.x + x`, `o.y + y`).
2. It clamps these new values between 0 and the respective limits (`lx`, `ly`) using `Math.min` and `Math.max`.
3. It updates `this.offset` and returns true if any movement occurred.

### Revealing Content Flow
1. The `reveal(box: { x: number; y: number; width: number; height: number })` method calculates the required scroll amount for both X and Y axes using the internal `need` helper function.
2. It then passes these calculated amounts to `this.scrollBy()`.

## Changing it
### Adjusting Scroll Bar Appearance
1. Modify `barSize` to change the thickness of the scroll bars.
2. Modify `barColor` to change the color of the scroll bars, using instances of `Color` ([../core/color.md]).
3. If the scroll bars should not appear, set `barSize` to 0.

### Modifying Scroll Behavior
1. To change how quickly the scroll slows down, modify the constant `FRICTION` at the top of the file.
2. To change the initial speed of an automatic scroll, call `throw(x, y)` on the instance.

## Contracts & pitfalls
- The `limit` property relies on `content` and `view` being correctly set to represent the total size and visible area of the content.
- `scrollBy` enforces clamping; attempts to scroll beyond `limit` will result in no change to the offset.
- The `update` method relies on `elapsed` being a positive value representing time passed.
- `paintBars` assumes `node` passed to it has valid `width` and `height` properties for calculating bar lengths.

## Configuration
No configuration.
