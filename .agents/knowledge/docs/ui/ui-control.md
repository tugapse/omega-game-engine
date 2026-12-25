# UiControl (`src/ui/ui-control.ts`)

This abstract class defines the base behavior for any interactive user interface element that responds to input from a pointer, keyboard, or gamepad.

## Look here to
- How to implement pointer interaction (pointerDown, pointerMove, pointerUp) for a new UI control.
- Where to define the visual feedback (hoverShade, pressedShade) for a control.
- How to make a control respond to keyboard navigation using the `arrow` method.
- How to trigger methods on sibling behaviors attached to the same entity using `tell`.

## Not here
- The definition of a visual element itself: handled by `UiElement` ([ui/ui-element.md]).
- The specific structure of the UI tree: handled by `UiNode` ([ui/ui-node.md]).
- The rendering pipeline details: handled by `UiPainter` ([ui/ui-painter.md]).

## How it works
### Base Interaction Flow
1. Input events (pointerDown, pointerMove, pointerUp, submit, arrow) are received by the concrete subclass implementing `UiControl`.
2. State variables (`hovered`, `pressed`, `focused`) are updated based on input events.
3. The `shade` getter determines the visual overlay: if `interactable` is false, it returns null; otherwise, it returns `pressedShade` if `pressed` is true, or `hoverShade` if `hovered` is true.
4. The `paint` method (which must be overridden) uses the calculated state to draw the element.
### Behavior Communication Flow
1. When `tell(method, value)` is called, the method iterates over `this.parent?.behaviours`.
2. For each behaviour, it checks if the behaviour is the control itself or if it possesses the requested `method` as a function.
3. If checks pass, the method is called on the behaviour, wrapped in a try/catch block to log errors to `console.error`.

## Changing it
### Implementing a new interactive control
1. Extend `UiControl` to create the new control type.
2. Override `pointerDown`, `pointerMove`, `pointerUp`, `submit`, and `arrow` to define specific interaction logic for the new control.
3. Override `paint` to define the visual representation of the control.

### Modifying visual feedback states
1. Adjust the `hoverShade` or `pressedShade` properties on the subclass instance to change the visual appearance during interaction.
2. Update `disabledOpacity` if the visual appearance when disabled needs to change.

## Contracts & pitfalls
- `blocksPointer` defaults to true and must be explicitly set to false if the control should allow input to pass through it.
- The `shade` getter relies on `interactable` being true; if `interactable` is false, `shade` must be null.
- The `tell` method assumes that any behaviour it calls has a function matching the requested `method` name; failures are caught but logged to `console.error`.
- The `arrow` method returns `false` by default, meaning focus will generally move away unless the subclass explicitly returns `true`.

## Configuration
No configuration.
