/** A rectangle of the XY plane, in world units. */
export interface Area2D {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A light that casts 2D shadows, as far as the mask's area cares. */
export interface ShadowLight2D {
  x: number;
  y: number;
  range: number;
}

/**
 * Where the occlusion mask of a frame lies. Pure.
 *
 * It holds what the camera sees, and as much around it as the reach of the
 * lights that cast shadows: a wall just out of sight still shades the floor
 * in sight. It is never more than three views wide, so the mask keeps its
 * detail.
 */
export class Shadows2DArea {
  static around(view: Area2D, lights: readonly ShadowLight2D[]): Area2D {
    let margin = 0;
    for (const light of lights) margin = Math.max(margin, light.range);
    const mx = Math.min(margin, view.width), my = Math.min(margin, view.height);
    return { x: view.x - mx, y: view.y - my, width: view.width + 2 * mx, height: view.height + 2 * my };
  }

  /** The part of the z = 0 plane a camera sees: by its half height (orthographic size) and aspect. */
  static view(centerX: number, centerY: number, halfHeight: number, aspect: number): Area2D {
    const halfWidth = halfHeight * (aspect > 0 ? aspect : 1);
    return { x: centerX - halfWidth, y: centerY - halfHeight, width: 2 * halfWidth, height: 2 * halfHeight };
  }

  /** The mask's size in pixels: `longSide` on the area's longer side, the other in proportion. */
  static pixels(area: Area2D, longSide: number): [number, number] {
    const ratio = area.width / Math.max(area.height, 1e-6);
    return ratio >= 1
      ? [longSide, Math.max(1, Math.round(longSide / ratio))]
      : [Math.max(1, Math.round(longSide * ratio)), longSide];
  }
}
