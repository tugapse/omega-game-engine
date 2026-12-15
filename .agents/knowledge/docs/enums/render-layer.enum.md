# RenderLayer (`enums/render-layer.enum.ts`)

This file defines the fixed numerical ordering for various rendering layers used within the engine pipeline to control drawing sequence.

## Look here to
- What are the defined drawing layers in the rendering pipeline?
- How do I ensure a specific element draws before or after the main scene content?
- What is the numerical order of `OPAQUE` versus `TRANSPARENT` elements?

## Not here
- Logic for drawing elements: Handled by the engine pipeline ([engine.md](/engine.md)).
- Specific rendering implementations: These are external to this definition file.

## How it works
Definitions only: no runtime flow. This file defines the constant values for the `RenderLayer` enum: `PRE_SCENE` (1), `OPAQUE` (2), `TRANSPARENT` (3), `POST_SCENE` (4), and `SKYBOX` (5).

## Changing it
### Adding a new rendering layer
1. Add a new numerical value to the `RenderLayer` enum (e.g., `NEW_LAYER = X`).
2. Update any code that consumes this enum to use the new layer value.

## Contracts & pitfalls
- The numerical values (1 through 5) dictate the drawing order; changing these values will change the rendering sequence.
- The order of definition in the enum dictates the numerical sequence.

## Configuration
No configuration.
