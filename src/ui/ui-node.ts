// An element placed on its canvas, as the last frame had it.
import type { AffineMatrix } from '../core/quads/affine';
import type { QuadClip } from '../core/quads/quad-batch';
import type { SceneEntity } from '../entities/entity';
import type { UiRect } from './ui-rect';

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
  /** Where it can be seen, in the canvas's space. */
  clip: QuadClip;
  opacity: number;
}
