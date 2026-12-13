# RenderLayer enum (enums/render-layer.enum.ts)

This file defines an enumeration that specifies the rendering order layers for graphical elements.

## Look here to
- What are the defined rendering stages for scene elements?
- How can I change the order of rendering layers?
- Which specific rendering layers exist (e.g., opaque vs. transparent)?

## Not here
*(Fallback: omit the section when nothing relevant.)*

## How it works
Definitions only: no runtime flow. This file defines five discrete, ordered integer constants representing rendering layers: `PRE_SCENE` (1), `OPAQUE` (2), `TRANSPARENT` (3), `POST_SCENE` (4), and `SKYBOX` (5).

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The integer values define the strict rendering order; changing these values will alter the visual sequence of rendering.
- The enum values are fixed integers (1 through 5) and must be respected by consuming rendering logic.

## Configuration
No configuration.
