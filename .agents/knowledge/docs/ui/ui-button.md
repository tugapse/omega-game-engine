# UiButton (`src/ui/ui-button.ts`)

This file defines the `UiButton` class, which extends `UiControl` to implement interactive button behavior for UI elements.

## Look here to
- How to trigger the primary click event (`onClick`) on a button.
- How to hook into the button being held down (`onPress`) or released (`onRelease`).
- What happens when the button is clicked while the pointer is inside the element (`pointerUp` logic).
- How to instantiate a `UiButton` correctly using `UiButton.instanciate()`.

## Not here
- The definition of the base `UiControl` class or its fields.
- The structure of the `UiEvent` objects used for signaling.
- The definition of `UiNode` used in `pointerUp`.

## How it works
### Button Interaction Flow
1. A pointer event triggers `pointerDown()`, which emits the `onPress` event.
2. A pointer event triggers `pointerUp(_node, inside)`.
3. If `inside` is true during `pointerUp()`, the `submit()` method is called.
4. `submit()` emits the `onClick` event and calls `tell('onUiClick')`.
5. `pointerUp()` always emits the `onRelease` event.

## Changing it
### Modifying the click submission logic
1. Modify the condition within `override pointerUp(_node: UiNode, inside: boolean): void` to change when `submit()` is called.
2. If changing the submission logic affects downstream listeners, ensure those listeners are aware of the new trigger condition.

## Contracts & pitfalls
- The `submit()` method is only called if `pointerUp()` is executed and the `inside` parameter is true.
- The button emits three distinct events: `onPress` (down), `onRelease` (up), and `onClick` (submission).
- The `tell('onUiClick')` call in `submit()` relies on other entities listening for the 'onUiClick' message.

## Configuration
No configuration.
