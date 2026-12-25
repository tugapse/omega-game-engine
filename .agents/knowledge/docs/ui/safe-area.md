# SafeArea (`src/ui/safe-area.ts`)

This file provides a static class, `SafeArea`, responsible for programmatically determining the safe area insets (top, bottom, left, right) of the viewport, accounting for device notches and rounded corners.

## Look here to
- How to retrieve the current safe area insets for layout calculations?
- What is the mechanism used to probe for safe area dimensions?
- How to ensure the safe area measurement is not queried too frequently?

## Not here
- Definitions of `UiSides`: This type is imported from [ui/ui-layout.md](/src/ui/ui-layout.md).

## How it works
### Retrieving Insets
1. Check if `document` and `document.body` exist; if not, return `NONE`.
2. Check if the time elapsed since the last measurement (`SafeArea.at`) is less than 500ms; if so, return the previously stored `SafeArea.kept` values.
3. If no probe element exists (`!SafeArea.probe`), create a hidden `div` element, style it to apply padding using `env(safe-area-inset-*)`, and append it to `document.body`.
4. Calculate the pixel values from the computed padding of the probe element using `getComputedStyle(SafeArea.probe)`.
5. Update `SafeArea.kept` with these new pixel values and return them.

## Changing it
### Adjusting the measurement throttling time
1. Modify the threshold value in the check: `if (now - SafeArea.at < 500)`.
2. Update the constant used in the comparison if necessary.

## Contracts & pitfalls
- The measurement is throttled to execute at most once every 500ms.
- The probe element is appended directly to `document.body` and must be managed if removal is required outside of this scope.
- The function relies on the existence of `document` and `document.body` to function; otherwise, it returns `NONE`.

## Configuration
No configuration.
