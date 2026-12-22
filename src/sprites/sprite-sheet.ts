/** Where one frame of a sprite sheet is in its texture, as the unlit shader's uv scale and offset. */
export interface SpriteFrameUv {
  scale: [number, number];
  offset: [number, number];
}

/**
 * A texture cut into a grid of equal frames, numbered left to right and top
 * to bottom from 0 (as sprite sheets are drawn).
 */
export class SpriteSheet {
  /** How many frames a grid has. */
  static frameCount(columns: number, rows: number): number {
    return Math.max(1, Math.floor(columns)) * Math.max(1, Math.floor(rows));
  }

  /** The size of one frame in pixels. */
  static frameSize(width: number, height: number, columns: number, rows: number): [number, number] {
    return [width / Math.max(1, Math.floor(columns)), height / Math.max(1, Math.floor(rows))];
  }

  /**
   * The uv scale and offset that show `frame` on a quad whose uvs go from (0, 0)
   * at its top left to (1, 1) at its bottom right; a flip mirrors the frame in place.
   */
  static frameUv(columns: number, rows: number, frame: number, flipX = false, flipY = false): SpriteFrameUv {
    const cols = Math.max(1, Math.floor(columns)), rws = Math.max(1, Math.floor(rows));
    const count = cols * rws;
    const index = ((Math.floor(frame) % count) + count) % count;
    const col = index % cols, row = Math.floor(index / cols);
    const w = 1 / cols, h = 1 / rws;
    return {
      scale: [flipX ? -w : w, flipY ? -h : h],
      offset: [flipX ? (col + 1) * w : col * w, flipY ? (row + 1) * h : row * h],
    };
  }
}
