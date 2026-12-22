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
  /**
   * How far inside its frame a quad samples, as a share of the frame: a pixel
   * exactly on the edge of a frame may otherwise read the next frame of the
   * image (thin lines between tiles). Small enough to miss no pixel of the frame.
   */
  static readonly EDGE_INSET = 0.001;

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
   * `inset` keeps that share of the frame off each edge (see EDGE_INSET).
   */
  static frameUv(columns: number, rows: number, frame: number, flipX = false, flipY = false, inset = 0): SpriteFrameUv {
    const cols = Math.max(1, Math.floor(columns)), rws = Math.max(1, Math.floor(rows));
    const count = cols * rws;
    const index = ((Math.floor(frame) % count) + count) % count;
    const col = index % cols, row = Math.floor(index / cols);
    const w = 1 / cols, h = 1 / rws, iw = w * inset, ih = h * inset;
    const sw = w - 2 * iw, sh = h - 2 * ih;
    return {
      scale: [flipX ? -sw : sw, flipY ? -sh : sh],
      offset: [flipX ? (col + 1) * w - iw : col * w + iw, flipY ? (row + 1) * h - ih : row * h + ih],
    };
  }
}
