# IRendererBehaviour (`src/interfaces/renderer-behaviour.ts`)

This interface defines the contract for any object that intends to manage and interact with a WebGL2 rendering context.

## Look here to
- How do I ensure a component has access to the active WebGL2 context?
- What methods must an object implement to be considered a valid renderer behaviour handler?
- Where is the mechanism to inject the `WebGL2RenderingContext` into a renderer implementation?

## Not here
- The concrete implementation details of rendering logic.
- The definition of the `WebGL2RenderingContext` itself.

## How it works
Definitions only: no runtime flow. This file defines the `IRendererBehaviour` interface, which mandates the presence of a private `_gl` property holding a `WebGL2RenderingContext` and requires the implementation of the `setGl` method to inject that context.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- Any class implementing `IRendererBehaviour` must provide a concrete implementation for `setGl(gl: WebGL2RenderingContext): void`.
- The `_gl` property must be initialized or set via `setGl` before rendering operations are attempted.

## Configuration
No configuration.
