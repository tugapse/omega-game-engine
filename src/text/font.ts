// A font: a file of the project or one the device has. Its characters are drawn
// into the shared atlas the first time they are needed. Lengths are in ems: 1 is
// the size of the text.
import { Resources } from '../core/resources/resources';
import { DistanceField } from './distance-field';
import { GlyphAtlas, GlyphSlot } from './glyph-atlas';
import { CanvasGlyphSource, GLYPH_SIZE, GLYPH_SPREAD, GlyphSource } from './glyph-source';

/**
 * @interface Glyph
 * @description A character representation within a font, detailing its geometric properties and rendering slot.
 */
export interface Glyph {
  /** How far the pen moves after it. */
  advance: number;
  /** Its box from the pen on the baseline, y down, with room for outlines. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Where its pixels are; null: nothing to draw (a space). */
  slot: GlyphSlot | null;
}

/**
 * @interface FontChoice
 * @description Defines the specific parameters required to select a particular font variant.
 */
export interface FontChoice {
  /** A font file (`asset://...`, a URL), the name of a font the device has, or empty for the system's. */
  font: string;
  /** 100 to 900; 400 is normal, 700 bold. */
  weight: number;
  italic: boolean;
}

/** Characters drawn per frame take at most this long (ms): more wait for the next ones. */
const FRAME_BUDGET = 6;

let files = 0;

/**
 * @class Font
 * @description Represents a specific font variant (defined by weight and slant). It manages glyph caching and loading.
 */
export class Font {
  /** What draws the characters. */
  static source: GlyphSource = new CanvasGlyphSource();

  private static readonly fonts = new Map<string, Font>();
  private static readonly families = new Map<string, Promise<string>>();
  private static spent = 0;

  /** False while its file loads. */
  ready = false;
  /** Set when its file could not be loaded: the system's font stands in. */
  failed = false;
  /** Height over the baseline. */
  ascent = 0.9;
  /** Height under the baseline. */
  descent = 0.25;

  private css = '';
  private readonly glyphs = new Map<string, Glyph>();
  private readonly kernings = new Map<string, number>();
  private readonly loading: Promise<void>;

  /**
   * @constructor
   * @param {FontChoice} choice - The parameters defining this font instance.
   */
  private constructor(readonly choice: FontChoice) {
    this.loading = this.load();
  }

  /**
   * @static
   * @method get
   * @description Retrieves or creates a Font instance based on the provided FontChoice, ensuring a singleton per choice.
   * @param {FontChoice} choice - The font selection criteria.
   * @returns {Font} The Font instance matching the choice.
   */
  static get(choice: FontChoice): Font {
    const key = `${choice.font}|${choice.weight}|${choice.italic}`;
    let font = Font.fonts.get(key);
    if (!font) Font.fonts.set(key, (font = new Font({ font: choice.font, weight: choice.weight, italic: choice.italic })));
    return font;
  }

  /**
   * @static
   * @method isFile
   * @description Checks if a given font string appears to be a file path or URI that needs loading.
   * @param {string} font - The font identifier string.
   * @returns {boolean} True if the font string suggests a file load is necessary.
   */
  static isFile(font: string): boolean {
    return /[/:]|\.(ttf|otf|woff2?)$/i.test(font);
  }

  /**
   * @static
   * @method clear
   * @description Clears all cached Font instances and font family mappings, useful when font assets change.
   */
  static clear(): void {
    Font.fonts.clear();
    Font.families.clear();
  }

  /**
   * @static
   * @method beginFrame
   * @description Resets the frame budget counter at the start of a new rendering frame.
   */
  static beginFrame(): void {
    Font.spent = 0;
  }

  /**
   * @method whenReady
   * @description Returns the promise that resolves when this font's asset loading is complete.
   * @returns {Promise<void>} A promise that resolves when the font is ready.
   */
  whenReady(): Promise<void> {
    return this.loading;
  }

  /**
   * @method glyph
   * @description Attempts to retrieve a glyph for a given character. If not cached, it draws it into the atlas, respecting the frame budget.
   * @param {string} character - One character (including its accents) to retrieve.
   * @returns {Glyph | undefined} The glyph object if successfully retrieved or drawn, or undefined if the frame budget is exceeded.
   */
  glyph(character: string): Glyph | undefined {
    const known = this.glyphs.get(character);
    if (known) return known;
    if (Font.spent > FRAME_BUDGET) return undefined;
    const start = performance.now();
    const advance = Font.source.advance(this.css, character) / GLYPH_SIZE;
    const image = Font.source.draw(this.css, character);
    const glyph: Glyph = { advance, left: 0, top: 0, width: 0, height: 0, slot: null };
    if (image) {
      const distances = DistanceField.from(image.coverage, image.width, image.height, GLYPH_SPREAD);
      glyph.slot = GlyphAtlas.shared.add(distances, image.width, image.height);
      for (const side of ['left', 'top', 'width', 'height'] as const) glyph[side] = image[side] / GLYPH_SIZE;
    }
    this.glyphs.set(character, glyph);
    Font.spent += performance.now() - start;
    return glyph;
  }

  /**
   * @method advance
   * @description Calculates the horizontal distance the pen should move after rendering a specific character.
   * @param {string} character - The character whose advance value is required.
   * @returns {number} The calculated advance value in ems.
   */
  advance(character: string): number {
    return this.glyphs.get(character)?.advance ?? Font.source.advance(this.css, character) / GLYPH_SIZE;
  }

  /**
   * @method kerning
   * @description Calculates the adjustment needed between two adjacent characters to improve spacing.
   * @param {string} a - The first character in the pair.
   * @param {string} b - The second character in the pair.
   * @returns {number} The kerning adjustment value.
   */
  kerning(a: string, b: string): number {
    const pair = a + '\u0000' + b;
    let k = this.kernings.get(pair);
    if (k === undefined) {
      k = Font.source.advance(this.css, a + b) / GLYPH_SIZE - this.advance(a) - this.advance(b);
      this.kernings.set(pair, k);
    }
    return k;
  }

  /**
   * @private
   * @method load
   * @description Handles the asynchronous loading of the font file, setting up the CSS style and metrics.
   * @returns {Promise<void>} A promise that resolves when the font is fully loaded and ready.
   */
  private async load(): Promise<void> {
    const { font, weight, italic } = this.choice;
    let family = font ? `"${font.replace(/"/g, '')}", sans-serif` : 'system-ui, sans-serif';
    if (Font.isFile(font)) {
      try {
        family = `"${await Font.familyOf(font)}", sans-serif`;
      } catch (error) {
        console.warn(`Font ${font} could not be loaded; using the system's.`, error);
        this.failed = true;
        family = 'system-ui, sans-serif';
      }
    }
    this.css = `${italic ? 'italic ' : ''}${weight} ${GLYPH_SIZE}px ${family}`;
    const m = Font.source.metrics(this.css);
    this.ascent = m.ascent / GLYPH_SIZE;
    this.descent = m.descent / GLYPH_SIZE;
    this.ready = true;
  }

  /**
   * @private
   * @static
   * @method familyOf
   * @description Loads a font file once and returns the canonical family name assigned to it. Caches results to prevent redundant loading.
   * @param {string} uri - The URI of the font file to load.
   * @returns {Promise<string>} A promise resolving to the assigned font family name.
   */
  private static familyOf(uri: string): Promise<string> {
    let family = Font.families.get(uri);
    if (!family) {
      family = (async () => {
        const name = `omega-font-${++files}`;
        const face = new FontFace(name, await Resources.for().loadBinary(uri));
        await face.load();
        (document.fonts as unknown as { add(face: FontFace): void }).add(face);
        return name;
      })();
      Font.families.set(uri, family);
      // A failure is not kept: the next text that asks tries again.
      family.catch(() => Font.families.delete(uri));
    }
    return family;
  }
}