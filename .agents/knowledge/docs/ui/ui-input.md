# UiInput (`src/ui/ui-input.ts`)

This file implements the `UiInput` control, which renders a text field allowing user input, managing its state, and handling keyboard/mouse interactions via a hidden HTML input element.

## Look here to
- How to change the visual appearance (color, font, size) of the input field?
- Where is the logic for handling text input when the user clicks into the field?
- How to customize the behavior when the user presses Enter or clicks outside the input?
- What controls the maximum number of characters allowed in the input?
- How to implement password masking for the input value?

## Not here
- The definition of the underlying text rendering structure: `TextBlock` ([text/text-block.md]).
- The logic for calculating text layout metrics: `TextLayout` ([text/text-layout.md]).
- The definition of color structures: `Color` ([core/color.md]).

## How it works
### Starting input editing
1. A user interaction triggers `UiInput.submit()`.
2. If `this._field` is null and `document` is available, a hidden `<input>` element is created and appended to `document.body`.
3. Event listeners are attached to this new field: `input` updates `this.value` and emits `onChange`, `keydown` checks for 'Enter'/'Escape' to call `end()` and emit `onSubmit`, and `blur` calls `end()`.
4. The field is focused, and `this._field` is set to the new element, setting `UiInteraction.editing` to `this`.

### Stopping input editing
1. `UiInput.end()` is called when the input loses focus or the user explicitly triggers it.
2. `this._field` is set to null, and `UiInteraction.editing` is cleared if it points to this instance.
3. The associated HTML input element is removed from `document.body`.

### Painting the input field
1. `UiInput.paint()` determines the displayed text (`shown`), which is either the value, the placeholder, or repeated dots if `password` is true.
2. It calculates the text layout using `this._block.layout()` based on the determined style.
3. It calculates the necessary horizontal slide (`this._slide`) to keep the caret visible within the available room.
4. The painter draws the text using `painter.text()` and draws a selection box if `this._field` exists and selection is active.
5. A blinking caret is drawn periodically if `this._field` exists and selection is active.

## Changing it
### Changing input appearance
1. Modify `this.font`, `this.size`, `this.color`, or `this.placeholderColor` properties on `UiInput`.
2. Ensure the `style()` method correctly maps these properties to the `TextStyle` structure used by `TextBlock`.

### Modifying submission behavior
1. Change the logic within the `keydown` listener inside `UiInput.submit()` to alter what keys trigger `onSubmit` or `end()`.
2. If changing the focus behavior after submission, ensure the canvas focus call `(this.canvas as HTMLElement | null)?.focus?.()` is correctly handled.

## Contracts & pitfalls
- The input relies on the global `document` object being present for `submit()` to function correctly.
- The `onChange` event emits the current `this.value` string whenever the underlying HTML input changes.
- The `onSubmit` event emits the final `this.value` string when Enter is pressed.
- The `paint` method relies on `UiInteraction.canvases[0]` existing to access the canvas for caret drawing.
- The `_slide` calculation logic must be respected if the caret position needs to be precisely controlled during painting.

## Configuration
No configuration.
