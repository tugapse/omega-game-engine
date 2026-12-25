# TextStyle (`src/text/text-style.ts`)

This file defines the `TextStyle` interface, which encapsulates all visual properties for rendering text, applicable both on the interface and in the world.

## Look here to
- What properties define the visual appearance of text in the system?
- Where is the list of fields used for saving a text style stored?
- How are font, size, and color properties structured for text rendering?
- What are the specific parameters for text shadows and outlines?

## Not here
- Text layout alignment definitions: found in [text/text-layout.md](/src/text/text-layout.md).
- Color definitions: found in [core/color.md](/src/core/color.md).

## How it works
Definitions only: no runtime flow. This file defines the `TextStyle` interface, which holds all parameters like `text`, `font`, `weight`, `size`, `color`, `align`, `letterSpacing`, `lineSpacing`, `outline`, `outlineColor`, `shadow`, `shadowColor`, `shadowOffset`, and `shadowBlur`. It also exports `TEXT_STYLE_FIELDS`, a constant array listing all keys of `TextStyle`.

## Changing it
### Modifying Text Appearance Properties
1. Update the `TextStyle` interface in `src/text/text-style.ts` to add or modify a visual property (e.g., adding a `kerning` field).
2. If the new property needs to be persisted or serialized, update the `TEXT_STYLE_FIELDS` array in `src/text/text-style.ts` to include the new key.

## Contracts & pitfalls
- The `font` string must conform to the expected format: an asset path (`asset://...`), a known device font name, or an empty string for system default.
- `weight` must be a number between 100 and 900.
- `size` is measured in the units the text is in (pixels for interface, metres for world).
- `outline` must be at most a sixth of the `size`.

## Configuration
No configuration.
