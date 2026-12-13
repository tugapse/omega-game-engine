# Colors (`src/core/colors.ts`)

This file provides a static collection of predefined, named `Color` instances for use throughout the application.

## Look here to
- Find the RGB/RGBA values for a specific named color like `darkSlateBlue` or `coral`.
- Access a standard color constant without instantiating a new `Color` object.
- Determine if a specific color name exists in the predefined set.

## Not here
- Logic for how a `Color` object is constructed or manipulated (see `core/color.ts`).
- Any runtime flow involving color application or rendering.

## How it works
### Accessing a predefined color
1. A consumer accesses a static getter on the `Colors` class (e.g., `Colors.red`).
2. The getter executes, calling `new Color(R, G, B, A)` with hardcoded values.
3. The resulting `Color` instance is returned.

## Changing it
### Adding a new predefined color
1. Add a new static getter to the `Colors` abstract class.
2. Define the getter to return `new Color(R, G, B, A)` using the desired color values.
3. Ensure the new color name is documented if it has semantic meaning.

## Contracts & pitfalls
- All getters return a new instance of `Color` based on fixed RGB/RGBA values; they do not cache or modify state.
- The `Colors` class is abstract, meaning it cannot be instantiated directly.
- The `Color` class (imported from `./color`) must correctly handle the provided R, G, B, and A values.

## Configuration
No configuration.
