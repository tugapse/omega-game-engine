# UiElement (`src/ui/ui-element.ts`)

This abstract class defines the fundamental interface for any visible component within the UI system, inheriting behavior and requiring implementations for drawing and sizing.

## Look here to
- Implement a new visual component that draws itself on screen.
- Define how a custom UI element should react to pointer events.
- Determine the required size of a custom element when constrained by a parent container.

## Not here
- The specific structure of the UI tree node: defined in [ui/ui-node.ts](/src/ui/ui-node.md).
- The drawing context or rendering pipeline: provided by [ui/ui-painter.ts](/src/ui/ui-painter.md).
- The specific logic for pointer interaction: handled by the base class [ui/ui-behaviour.ts](/src/ui/ui-behaviour.md).

## How it works
### Instantiating a UI Element
1. An instance of a concrete class extending `UiElement` is created.
2. The instance inherits state and methods from `UiBehaviour`.
3. The concrete class must implement `paint(painter: UiPainter, node: UiNode): void` to define its rendering logic.
4. The concrete class must implement `fitSize(_width: number | undefined): UiPoint | null` to define its preferred size or return `null` if it has no intrinsic size requirement.

## Changing it
### Adding a new UI element type
1. Create a new class extending `UiElement`.
2. Implement the `paint` method to define the drawing logic using the provided `UiPainter` and `UiNode`.
3. Implement `fitSize` to return the desired `UiPoint` or `null` based on the element's needs.

## Contracts & pitfalls
- The `paint` method must be implemented by any concrete subclass.
- The `fitSize` method must be implemented by any concrete subclass, returning `null` if the element has no intrinsic size.
- The `blocksPointer` property, if set to `true`, dictates that the element intercepts pointer events, preventing them from reaching elements beneath it or the game layer.

## Configuration
No configuration.
