# UiToggle (`src/ui/ui-toggle.ts`)

This class implements a UI toggle control, which can function as a simple on/off switch or as one choice within a mutually exclusive group of toggles.

## Look here to
- How to implement the group exclusivity logic when setting the state of a `UiToggle`.
- Where to modify the visual representation for the 'switch' look versus the default 'check' look.
- How to trigger the `onChange` event when the toggle state is programmatically set.
- What fields must be saved when persisting a `UiToggle` instance.

## Not here
- The definition of the `UiControl` base class or its general behavior ([ui/ui-control.md](/src/ui/ui-control.md)).
- The specific implementation details of `UiPainter` or `UiNode` ([ui/ui-painter.md](/src/ui/ui-painter.md), [ui/ui-node.md](/src/ui/ui-node.md)).
- The definition of `Color` used for colors ([core/color.md](/src/core/color.md)).

## How it works
### Setting the state (`set` method)
1. Check if the new state (`on`) is different from the current state (`this.on`). If identical, exit early.
2. If `on` is true AND `this.group` is set: Iterate through all objects in the parent's scene. For every object found that is also a `UiToggle` and belongs to the same `this.group`, call `other.set(false)` on that other toggle.
3. Set `this.on = on`.
4. Emit the change event: `this.onChange.emit(on)`.
5. Notify the system: `this.tell('onUiChange', on)`.

### User interaction (`submit` method)
1. If `this.group` is set, the toggle is set to `true` (selecting it).
2. If `this.group` is empty, the toggle is set to the opposite of its current state (`!this.on`).

### Rendering (`paint` method)
1. Determine the color based on `this.on` state, using `this.onColor` or `this.offColor`.
2. If `this.look` is 'switch': Draw a main box, then draw a smaller knob box positioned based on `this.on` state.
3. If `this.look` is 'check': Draw the main colored box. If `this.on` is false, exit painting. Otherwise, draw two specific lines forming a checkmark shape using the `line` helper function.

## Changing it
### Changing the group exclusivity behavior
1. Modify the logic inside `set(on: boolean)` to alter how other toggles in the group are affected when this toggle is turned on.
2. If the group logic needs to be conditional on other properties, ensure the check `if (on && this.group)` is appropriately guarded.

### Modifying the visual appearance of the 'switch' look
1. Adjust the parameters within the `if (this.look === 'switch')` block in `paint(painter, node)`.
2. Change `w`, `gap`, or `knob` calculations to alter the size or spacing of the switch elements.

## Contracts & pitfalls
- When `this.group` is set, calling `set(true)` on this toggle will force all other toggles in the same group to `false`.
- The `submit()` method's behavior depends entirely on whether `this.group` is empty or not.
- The `paint` method relies on `node.height` and `node.width` being available and non-zero for correct scaling.
- The `set` method relies on `this.parent?.scene?.objects` existing and containing objects that implement `getBehaviours(UiToggle)`.

## Configuration
No configuration.
