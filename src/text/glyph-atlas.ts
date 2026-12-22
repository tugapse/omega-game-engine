// The characters drawn so far, of every font, packed into square pages. The
// pixels stay in memory, so each WebGL context gets its own copy (the editor
// has more than one) and only what is new is sent to the GPU.

/** Where a character is in the atlas, in pixels. */
export interface GlyphSlot {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Defines a shelf within a page for packing glyphs. */
interface Shelf { page: number; y: number; height: number; x: number }
/** Tracks the state of a texture associated with a specific WebGL context. */
interface AtlasTexture { texture: WebGLTexture; pages: number; sent: number }

/** Side of a page (px). The shader has the same number. */
export const ATLAS_SIZE = 1024;
/** Pages at most: then new characters are left out, with a warning. */
const MAX_PAGES = 8;

/** Packs characters and keeps their textures up to date. */
export class GlyphAtlas {
  /** The atlas all the fonts share: text of several fonts is drawn together. */
  static readonly shared = new GlyphAtlas();

  private readonly pages: Uint8Array[] = [];
  private readonly shelves: Shelf[] = [];
  /** Every slot in the order it was filled: what a texture still lacks. */
  private readonly slots: GlyphSlot[] = [];
  private readonly textures = new WeakMap<WebGL2RenderingContext, AtlasTexture>();
  private full = false;

  /**
   * How many pages there are.
   * @returns The current number of pages in the atlas.
   */
  get pageCount(): number {
    return this.pages.length;
  }

  /**
   * How many characters there are.
   * @returns The total number of glyph slots currently packed.
   */
  get glyphCount(): number {
    return this.slots.length;
  }

  /**
   * Adds a character's pixels to the atlas.
   * @param pixels Its distances, row by row.
   * @param width Its width.
   * @param height Its height.
   * @returns Where it went (GlyphSlot), or null when there is no room left.
   */
  add(pixels: Uint8Array, width: number, height: number): GlyphSlot | null {
    const shelf = this.shelfFor(width, height);
    if (!shelf) return null;
    const slot = { page: shelf.page, x: shelf.x, y: shelf.y, width, height };
    shelf.x += width;
    const page = this.pages[slot.page];
    for (let row = 0; row < height; row++) {
      page.set(pixels.subarray(row * width, (row + 1) * width), (slot.y + row) * ATLAS_SIZE + slot.x);
    }
    this.slots.push(slot);
    return slot;
  }

  /**
   * The atlas as a texture array (one layer per page), with every character in it.
   * @param gl The context that draws.
   * @returns The WebGLTexture representing the atlas, or null if no pages exist.
   */
  texture(gl: WebGL2RenderingContext): WebGLTexture | null {
    if (!this.pages.length) return null;
    let t = this.textures.get(gl);
    if (!t) {
      t = { texture: gl.createTexture()!, pages: 0, sent: 0 };
      this.textures.set(gl, t);
    }
    if (t.sent === this.slots.length) return t.texture;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t.texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (t.pages !== this.pages.length) this.allocate(gl, t);
    else for (; t.sent < this.slots.length; t.sent++) this.send(gl, this.slots[t.sent]);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    return t.texture;
  }

  /** A new page: the texture is made again with all of them. */
  private allocate(gl: WebGL2RenderingContext, t: AtlasTexture): void {
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R8, ATLAS_SIZE, ATLAS_SIZE, this.pages.length, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    for (const [filter, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, filter, value);
    this.pages.forEach((pixels, page) =>
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, page, ATLAS_SIZE, ATLAS_SIZE, 1, gl.RED, gl.UNSIGNED_BYTE, pixels));
    t.pages = this.pages.length;
    t.sent = this.slots.length;
  }

  /** Sends a specific glyph slot's data to the GPU texture. */
  private send(gl: WebGL2RenderingContext, s: GlyphSlot): void {
    const pixels = new Uint8Array(s.width * s.height), page = this.pages[s.page];
    for (let row = 0; row < s.height; row++) {
      const from = (s.y + row) * ATLAS_SIZE + s.x;
      pixels.set(page.subarray(from, from + s.width), row * s.width);
    }
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, s.x, s.y, s.page, s.width, s.height, 1, gl.RED, gl.UNSIGNED_BYTE, pixels);
  }

  /**
   * Finds the best shelf for the given dimensions, or suggests a new one.
   * @param width The required width of the glyph.
   * @param height The required height of the glyph.
   * @returns The suitable Shelf object, or null if no space is available.
   */
  private shelfFor(width: number, height: number): Shelf | null {
    if (width > ATLAS_SIZE || height > ATLAS_SIZE) return null;
    let best: Shelf | null = null;
    for (const s of this.shelves) {
      if (s.height < height || s.x + width > ATLAS_SIZE) continue;
      if (!best || s.height < best.height) best = s;
    }
    if (best && best.height <= height * 1.5) return best;
    return this.newShelf(height) ?? best;
  }

  /**
   * Creates a new shelf, potentially allocating a new page if necessary.
   * @param wanted The desired height for the new shelf.
   * @returns The newly created Shelf, or null if the atlas is full.
   */
  private newShelf(wanted: number): Shelf | null {
    // Rows of round heights are shared by more characters.
    const height = Math.min(ATLAS_SIZE, Math.ceil(wanted / 8) * 8);
    let page = this.pages.length - 1;
    let y = page < 0 ? ATLAS_SIZE : this.shelves.reduce((end, s) => (s.page === page ? Math.max(end, s.y + s.height) : end), 0);
    if (y + height > ATLAS_SIZE) {
      if (this.pages.length >= MAX_PAGES) {
        if (!this.full) console.warn(`The glyph atlas is full (${this.slots.length} characters): new ones are not drawn.`);
        this.full = true;
        return null;
      }
      this.pages.push(new Uint8Array(ATLAS_SIZE * ATLAS_SIZE));
      page++;
      y = 0;
    }
    const shelf = { page, y, height, x: 0 };
    this.shelves.push(shelf);
    return shelf;
  }
}