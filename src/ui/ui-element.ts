// The base of what is seen: an element draws itself in its rectangle.
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';
import { UiBehaviour } from './ui-behaviour';
import type { UiPoint } from './ui-rect';

export abstract class UiElement extends UiBehaviour {
  /** It stops the pointer: what is under it, and the game, do not get it. */
  blocksPointer = false;

  /** Draws it. */
  abstract paint(painter: UiPainter, node: UiNode): void;

  /**
   * Its own size, for rectangles that fit what is in them; null: it has none.
   * @param _width The width it has to fit in, when its rectangle does not fit its width.
   */
  fitSize(_width: number | undefined): UiPoint | null {
    return null;
  }
}
