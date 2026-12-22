import { MAX_POINT_LIGHTS, MAX_SPOT_LIGHTS } from '../../core/render/lights-ubo';
import { Area2D } from './shadows-2d-area';

/**
 * The occlusion mask of the frame being drawn, as the sprite shader reads it
 * (Shadows2DPass writes it before the scene is drawn).
 */
export class Shadows2DState {
  /** Whether lit 2D renderers look for shadows this frame. */
  static on = false;
  static texture: WebGLTexture | null = null;
  static area: Area2D = { x: 0, y: 0, width: 1, height: 1 };
  /** How much 2D casters block each point and spot light (0: not at all). */
  static point: Float32Array = new Float32Array(MAX_POINT_LIGHTS);
  static spot: Float32Array = new Float32Array(MAX_SPOT_LIGHTS);

  static off(): void {
    Shadows2DState.on = false;
  }
}

/** The texture unit the sprite shader reads the mask from. */
export const SHADOWS_2D_UNIT = 5;
