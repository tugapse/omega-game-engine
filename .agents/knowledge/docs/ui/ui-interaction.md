# UiInteraction (`src/ui/ui-interaction.ts`)

This file manages the entire input handling pipeline for the UI, routing keyboard, pointer, and wheel events to the correct UI elements across all active scenes.

## Look here to
- How to register a new `UiCanvas` to receive input events.
- Where to find the currently focused `UiControl` element.
- How pointer movement translates into scrolling or control interaction.
- How to determine which `UiCanvas` is currently receiving input (modal vs. screen).
- How to programmatically focus a specific `UiControl` element.

## Not here
- The definition of a `UiCanvas` or `UiControl` itself ([ui/ui-canvas.md] or [ui/ui-control.md] - *Note: These are implied types, not in MANIFEST*).
- The specific logic for an element to block pointer events (checked via `UiElement` behaviour).
- The definition of `UiScroll` behavior logic (it is accessed via `getBehaviour(UiScroll)`).

## How it works
### Pointer Input Flow (Down/Move/Up)
1. `Pointer.router` calls `UiInteraction.down(pointer)` on pointer down.
2. `down` finds the `Hit` (canvas and node) and determines the `UiControl` (`control`).
3. If an `UiInteraction.editing` session exists and the control changes, `UiInteraction.editing.end()` is called.
4. A new `Session` is created and stored in `UiInteraction.sessions` for the pointer ID.
5. If a usable control exists, `control.pressed` is set to true, and `UiInteraction.send` is called to notify the control of the pointer down event.
6. `Pointer.router` calls `UiInteraction.move(pointer)` on pointer move.
7. `move` checks if the session is scrolling (`s.scroll`) and if sliding has been triggered (`s.sliding`).
8. If scrolling, it calculates the delta using `Affine.invert` and `Affine.apply` on the node matrix, updates `s.scroll.scrollBy`, and updates `s.speed`.
9. If not scrolling, `UiInteraction.send` is called to notify the control of the pointer move event.
10. `Pointer.router` calls `UiInteraction.up(pointer, cancelled)` on pointer up.
11. `up` deletes the session. If `s.sliding` was true, it checks velocity; if not cancelled and not still, it calls `s.scroll?.throw(s.speed.x, s.speed.y)`. Otherwise, it calls `UiInteraction.release`.

### Keyboard Input Flow
1. `Keybord.router` calls `UiInteraction.key(event)` on keyboard events.
2. If a modal is active or no control is focused, the event is ignored unless it is 'Enter' or ' '.
3. If the key is a directional key, `UiInteraction.arrow(key)` is called.
4. If the key is 'Tab', `UiInteraction.tab(event.shiftKey)` is called.
5. If 'Enter' or ' ' and a control is focused, `UiInteraction.submit()` is called.

### Navigation Flow (Arrow/Tab)
1. `UiInteraction.arrow(key)` checks if the focused control handles the arrow key; if not, it finds all available controls via `UiInteraction.controls()`.
2. It calculates the next control using `UiNavigation.next` based on the current focus and the key.
3. If a next control is found, `UiInteraction.focus()` is called on it.
4. `UiInteraction.tab(back)` finds the current index and calculates the next/previous index cyclically, then calls `UiInteraction.focus()`.

## Changing it
### Modifying Pointer Sliding Threshold
1. Change the constant `SLIDE_AFTER` in `src/ui/ui-interaction.ts` to adjust the distance required to trigger scroll sliding.
2. Verify that `UiInteraction.move` correctly uses this constant when checking the distance between `pointer.x - pointer.startX` and `pointer.y - pointer.startY`.

### Changing Input Routing on Canvas Removal
1. Modify `UiInteraction.remove(canvas: UiCanvas)` in `src/ui/ui-interaction.ts`.
2. Ensure that when a canvas is removed, the logic correctly calls `UiInteraction.focus(null)` and `UiInteraction.setHovered(null)` if the removed canvas contained the currently focused or hovered element.

### Altering Pointer Down Behavior
1. Modify `UiInteraction.down(pointer: PointerState)` in `src/ui/ui-interaction.ts`.
2. Adjust the logic that checks `UiInteraction.editing` to determine when to end an editing session based on the control's parent.

## Contracts & pitfalls
- `UiInteraction.canvases` must only contain canvases that are actively running scenes for `UiInteraction.answering()` to be accurate.
- The `UiInteraction.hit` function relies on `UiInteraction.answering()` to determine the correct drawing order (modal first, then screen order).
- Pointer movement relies on the `Affine` matrix being invertible for correct coordinate transformation during scrolling (`Affine.invert(node.matrix)`).
- The `UiInteraction.controls()` method assumes that any node containing a `UiControl` behaviour that is enabled and interactable is a valid target for navigation.
- The `UiInteraction.sessions` map uses `pointer.id` as the key; if pointer IDs are reused without proper cleanup, state will be corrupted.

## Configuration
No configuration.
