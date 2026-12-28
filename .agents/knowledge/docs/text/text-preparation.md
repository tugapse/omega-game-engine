# TextPreparation (`src/text/text-preparation.ts`)

This file manages the preparation and drawing readiness of text elements across all scene entities before they are displayed.

## Look here to
- Check if all text entities in a scene are ready to be drawn for the current frame.
- Determine if a specific text behaviour attached to an entity meets the criteria for being considered text.
- Verify if a specific font required by a `TextStyle` is loaded and contains all necessary glyphs.

## Not here
- The definition of a scene entity: see [entities/entity.md](/entities/entity.md).
- The structure of text styles or fonts: see ./text-style and ./font.md (implied).

## How it works
### Checking Frame Readiness
1. `TextPreparation.step(entities)` iterates over all provided `entities`.
2. For each entity, it iterates over its `behaviours`.
3. It checks if the behaviour is a text style using `TextPreparation.isText(b)`.
4. If it is text, it calls `TextPreparation.draw(b)`. If `draw` returns `false`, the loop immediately returns `false`, indicating text is still pending for the next frame.
5. If all entities and their text behaviours pass the check, `step` returns `true`.

### Checking Text Style Validity
1. `TextPreparation.isText(behaviour)` checks if the input object has `text` (string), `font` (string), and `lineSpacing` (number).

### Checking Font Glyph Availability
1. `TextPreparation.draw(style)` retrieves the required `Font` using `Font.get(style)`.
2. If `font.ready` is false, it returns `true` (deferring drawing).
3. It constructs a set of characters from `style.text` and the constant `DIGITS` ('0123456789').
4. It iterates over this set, skipping `\n`. If `font.glyph(character)` is false for any character, it returns `false` (indicating drawing is not ready).
5. If all characters are present, it returns `true`.

## Changing it
### Modifying which characters are checked for font readiness
1. Change the `DIGITS` constant in `src/text/text-preparation.ts`.
2. Update any related logic in `TextPreparation.draw` if the character set needs to change beyond simple addition.

## Contracts & pitfalls
- The `step` method relies on `entity.behaviours` containing objects that can be correctly evaluated by `TextPreparation.isText`.
- `TextPreparation.draw` assumes that `Font.get(style)` will return a valid `Font` instance or one with a `ready` property.
- The check for glyphs is exhaustive over the text content plus all digits ('0'-'9').
- If `font.ready` is false, `TextPreparation.draw` always returns `true`, deferring the check to the next frame.

## Configuration
No configuration.
