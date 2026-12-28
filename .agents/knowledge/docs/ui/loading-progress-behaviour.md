# LoadingProgressBehaviour (`src/ui/loading-progress-behaviour.ts`)

This file implements the `LoadingProgressBehaviour`, which controls the visual representation of loading progress (bar, text, image fill) specifically for the game's loading screen.

## Look here to
- change the default duration (`TRIAL`) for the progress bar to fill when no loading is active
- modify how the progress text is formatted, specifically the placeholders `{percent}` or `{scene}`
- adjust the logic that determines the progress value shown in `show()` based on `Scenes.loading`
- alter which child behaviours (`UiProgress`, `UiImage`, `UiText`, `TextBehaviour`) are updated when progress changes

## Not here
- The definition of how scenes are managed or accessed: managed by [managers/scenes.md](/managers/scenes.md).
- The specific implementation details of text display: handled by [text/text-behaviour.ts](/text/text-behaviour.md).
- The specific implementations of `UiProgress` or `UiImage` behaviours.

## How it works
### Updating Progress
1. `LoadingProgressBehaviour.update(elapsed)` is called, incrementing the internal `_time` by `elapsed`.
2. The method calculates the progress value: if `Scenes.loading` is null, it uses `Math.min(1, (this._time % (TRIAL * 1.25)) / TRIAL)`; otherwise, it uses `Scenes.progress`.
3. `this.show()` is called with the calculated progress value.
### Displaying Progress
1. `LoadingProgressBehaviour.show(part)` constructs the display string (`says`) by replacing `{percent}` and `{scene}` in the `this.text` template using the input `part` and `Scenes.loading`.
2. It iterates over `this.parent.behaviours`.
3. Based on the type of behaviour found (`UiProgress`, `UiImage`, `UiText`, or `TextBehaviour`), it updates the respective property (`value`, `amount`, or `text`) using the input `part` or the generated `says` string.

## Changing it
### Adjusting the default non-loading progress cycle
1. Modify the constant `TRIAL` at the top of the file to change the default fill time.
2. Ensure the calculation in `update()` uses the new `TRIAL` value.

### Changing the text template format
1. Modify the `this.text` property in `LoadingProgressBehaviour` to change the string template (e.g., changing `{percent}%` to something else).
2. Verify that the replacements in `show()` correctly handle the new template structure.

## Contracts & pitfalls
- The `show()` method relies on `this.parent.behaviours` containing instances of `UiProgress`, `UiImage`, `UiText`, or `TextBehaviour` for updates to occur.
- The logic in `update()` assumes `Scenes.loading` will be either `null` or a valid progress value when determining the progress source.
- The `show()` method assumes `Scenes.loading` is either null or a string that can be safely used in string replacement.

## Configuration
No configuration.
