/**
 * @fileoverview Defines the base class for all visual elements within the UI system.
 * This class provides fundamental behavior and structure for elements that need to be drawn
 * and interact with input within the application's user interface.
 */
// The base of what is seen: an element draws itself in its rectangle.
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';
import { UiBehaviour } from './ui-behaviour';
import type { UiPoint } from './ui-rect';

/**
 * Represents the abstract base class for any UI element.
 * It inherits behavior from UiBehaviour and defines the contract for drawing and sizing.
 * @abstract
 */
export abstract class UiElement extends UiBehaviour {
  /**
   * If true, this element intercepts pointer events, preventing them from reaching elements beneath it or the game itself.
   * @type {boolean}
   */
  blocksPointer = false;

  /**
   * Draws the element using the provided painter and node context.
   * @param {UiPainter} painter The tool used to render the element.
   * @param {UiNode} node The node context for the drawing operation.
   * @returns {void}
   */
  abstract paint(painter: UiPainter, node: UiNode): void;

  /**
   * Determines the element's preferred size based on available constraints.
   * If the element has no inherent size requirement, it returns null.
   * @param {number | undefined} _width The maximum width available for the element.
   * @returns {UiPoint | null} The calculated size (width and height) or null if size is unconstrained.
   */
  fitSize(_width: number | undefined): UiPoint | null {
    return null;
  }
}