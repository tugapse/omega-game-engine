/**
 * @description Defines the structure for a UI element within the rendering system.
 * This interface describes a node that exists on a canvas, holding its geometric
 * properties, transformation matrices, and clipping boundaries.
 */
// An element placed on its canvas, as the last frame had it.
import type { AffineMatrix } from '../core/quads/affine';
import type { QuadClip } from '../core/quads/quad-batch';
import type { SceneEntity } from '../entities/entity';
import type { UiPoint, UiRect } from './ui-rect';

export interface UiNode {
  entity: SceneEntity;
  rect: UiRect;
  /** The element it is in; null: the canvas. */
  parent: UiNode | null;
  /** Its size. Its own space starts at its top left. */
  width: number;
  height: number;
  /** Its box in its parent's space, before turning and scaling. */
  x: number;
  y: number;
  /** From its space to the canvas's. */
  matrix: AffineMatrix;
  /** From its parent's space to the canvas's, and its parent's size. */
  space: AffineMatrix;
  room: UiPoint;
  /** Its parent's layout puts it there, not its anchors. */
  inLayout: boolean;
  /** Where it can be seen, in the canvas's space. */
  clip: QuadClip;
  opacity: number;
}