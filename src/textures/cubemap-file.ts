/**
 * @fileoverview Cubemap files (`.cubemap`): six images around a point, each on a
 * side that has a name and an axis of the world. The one place that says which is which.
 */

/** A side of a cubemap file, by name. */
export type CubemapSide = 'front' | 'right' | 'back' | 'left' | 'top' | 'bottom';

type Direction = readonly [number, number, number];

/** Where a side is, and how its image lies on it as seen from inside the cube. */
export interface CubemapSideInfo {
  id: CubemapSide;
  /** The world axis it is towards: "+X", "-Z"... */
  axis: string;
  /** That axis as a direction. */
  forward: Direction;
  /** Where the image's right is. */
  right: Direction;
  /** Where the image's top is. */
  up: Direction;
  /** Its place after TEXTURE_CUBE_MAP_POSITIVE_X. */
  face: number;
}

/**
 * The six sides. Facing the front (-Z), the right image is on the right (+X):
 * the edges of a usual set of six images meet. The top image's lower edge and
 * the bottom image's upper edge touch the front.
 */
export const CUBEMAP_SIDES: readonly CubemapSideInfo[] = [
  { id: 'front', axis: '-Z', forward: [0, 0, -1], right: [1, 0, 0], up: [0, 1, 0], face: 5 },
  { id: 'right', axis: '+X', forward: [1, 0, 0], right: [0, 0, 1], up: [0, 1, 0], face: 0 },
  { id: 'back', axis: '+Z', forward: [0, 0, 1], right: [-1, 0, 0], up: [0, 1, 0], face: 4 },
  { id: 'left', axis: '-X', forward: [-1, 0, 0], right: [0, 0, -1], up: [0, 1, 0], face: 1 },
  { id: 'top', axis: '+Y', forward: [0, 1, 0], right: [1, 0, 0], up: [0, 0, 1], face: 2 },
  { id: 'bottom', axis: '-Y', forward: [0, -1, 0], right: [1, 0, 0], up: [0, 0, -1], face: 3 },
];

/** The image of each side, by URI; a side without one is black. */
export type CubemapImages = Partial<Record<CubemapSide, string>>;

/** Reads and writes cubemap files. */
export class CubemapFile {
  static readonly FORMAT = 'omega.cubemap';
  static readonly VERSION = 1;

  /** The file's text. */
  static write(images: CubemapImages): string {
    return JSON.stringify({ format: CubemapFile.FORMAT, version: CubemapFile.VERSION, data: { sides: CubemapFile.known(images) } }, null, 2);
  }

  /**
   * The images a file names.
   * @throws Error when the text is not a cubemap this engine reads.
   */
  static read(text: string): CubemapImages {
    const file = JSON.parse(text);
    if (file?.format !== CubemapFile.FORMAT) throw new Error('Not a cubemap file.');
    if (file.version > CubemapFile.VERSION) throw new Error(`Cubemap file version ${file.version} is newer than this engine (${CubemapFile.VERSION}).`);
    return CubemapFile.known(file.data?.sides ?? {});
  }

  /** Whether some bytes are a cubemap file and not a picture. */
  static is(bytes: Uint8Array): boolean {
    const start = new TextDecoder().decode(bytes.subarray(0, 200));
    return /^\s*\{/.test(start) && start.includes(`"${CubemapFile.FORMAT}"`);
  }

  private static known(sides: Record<string, unknown>): CubemapImages {
    const images: CubemapImages = {};
    for (const { id } of CUBEMAP_SIDES) if (typeof sides[id] === 'string' && sides[id]) images[id] = sides[id] as string;
    return images;
  }
}
