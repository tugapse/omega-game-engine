# IRendererBehaviour (`interfaces/renderer-behaviour.ts`)

This interface defines the contract for any object that implements rendering behavior using a WebGL2 context, ensuring standardized access to the GL context.

## Look here to
- What methods must a custom renderer implementation provide?
- How do I ensure my renderer implementation correctly receives the WebGL2 context?
- Where is the required WebGL2 context stored within a renderer implementation?

## Not here
- Specific rendering logic: implementation details are outside this interface contract.
- Context creation: The context itself is assumed to be provided externally.

## How it works
Definitions only: no runtime flow. This file defines the structure that any concrete renderer must adhere to by possessing a private `_gl` property and implementing the `setGl` method.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- Any implementing class must expose a `_gl` property of type `WebGL2RenderingContext`.
- The `setGl` method must be implemented to correctly assign the provided `WebGL2RenderingContext` to the internal `_gl` property.

## Configuration
No configuration.
