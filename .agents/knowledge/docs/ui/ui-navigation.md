# UiNavigation (`src/ui/ui-navigation.ts`)

This file manages navigation logic for UI elements based on gamepad input, determining the nearest element in a given direction and handling input repetition.

## Look here to
- How to find the nearest `UiNode` in a specific direction from a starting node.
- How to process gamepad input across frames to trigger UI movement.
- What the input repetition timing constants (`FIRST_REPEAT`, `REPEAT`) control.
- How to determine the center coordinates of a `UiNode` using its transformation matrix.

## Not here
- The definition of `UiNode` structure: defined in [ui/ui-node.md](/src/ui/ui-node.md).
- The definition of `UiDirectionKey`: defined in [ui/ui-control.md](/src/ui/ui-control.md).
- The implementation of affine transformations: found in [core/quads/affine.md](/src/core/quads/affine.md).

## How it works
### Processing Gamepad Input
1. `UiNavigation.update` is called per frame, gathering all connected gamepads via `navigator.getGamepads()`.
2. It checks for a general submit press (`SUBMIT`) and determines the current directional input (`key`) from either gamepad buttons (`CROSS`) or analog stick axes.
3. If a submit button is pressed and `UiNavigation.submitting` is false, `submit()` is called, and `UiNavigation.submitting` is set to true.
4. If the detected `key` differs from `UiNavigation.held`, the state is updated (`UiNavigation.held = key`), `UiNavigation.wait` is set to `FIRST_REPEAT`, and `move(key)` is called.
5. If the `key` is held and `UiNavigation.wait` decrements to zero or less, `UiNavigation.wait` is reset to `REPEAT`, and `move(key)` is called, enabling input repetition.

### Finding the Next Node
1. `UiNavigation.next` calculates the center coordinates of the `from` node using `UiNavigation.centre`.
2. It iterates through all provided `nodes`, skipping the `from` node.
3. For each node, it calculates a `score` based on how closely it aligns with the target direction (`along`) versus how far it is perpendicular (`aside`).
4. The node yielding the lowest `score` is returned as the `best` candidate.

## Changing it
### Adjusting Input Repetition Timing
1. Modify the constants `FIRST_REPEAT` or `REPEAT` in `src/ui/ui-navigation.ts` to change how quickly the UI moves when a direction is held.
2. If the input detection logic needs refinement, modify the threshold `STICK` or the mapping logic within `UiNavigation.update`.

### Changing Node Selection Metric
1. Modify the scoring calculation within `UiNavigation.next` by adjusting the weight applied to the perpendicular distance (`aside * 2.5`).
2. If the directional calculation needs to change, modify the logic determining `across` or `sign` based on `key`.

## Contracts & pitfalls
- `UiNavigation.update` relies on `navigator.getGamepads()` existing and returning an array of gamepad objects.
- The `next` function assumes that `UiNode` objects have a `matrix` property compatible with `Affine.apply`.
- The input state (`UiNavigation.held`, `UiNavigation.submitting`) is static and shared across all calls to `update`, implying single-threaded or synchronized access is required if multiple threads interact with the UI state.
- The scoring in `UiNavigation.next` prioritizes alignment (`along`) heavily, meaning nodes exactly on the axis but slightly further away might be chosen over nodes slightly off-axis but closer.

## Configuration
No configuration.
