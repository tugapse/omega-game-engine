// A font: a file of the project or one the device has. Its characters are drawn
// into the shared atlas the first time they are needed. Lengths are in ems: 1 is
// the size of the text.
import { LoadingWork } from '../core/loading/loading-work';
import { ProgramQueue } from '../core/loading/program-queue';
import { Resources } from '../core/resources/resources';
import { DistanceField } from './distance-field';
import { GlyphAtlas, GlyphSlot } from './glyph-atlas';
import { CanvasGlyphSource, GLYPH_SIZE, GLYPH_SPREAD, GlyphSource } from './glyph-source';

/** A character of a font. */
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

/** Which font to use. */
export interface FontChoice {
  /** A font file (`asset://…`, a URL), the name of a font the device has, or empty for the system's. */
  font: string;
  /** 100 to 900; 400 is normal, 700 bold. */
  weight: number;
  italic: boolean;
}

/** Characters drawn per frame take at most this long (ms): more wait for the next ones. */
const FRAME_BUDGET = 6;
/** The same behind a loading screen, where nobody plays. */
const LOADING_BUDGET = 40;

let files = 0;

/** A font at one weight and slant. */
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

  private constructor(readonly choice: FontChoice) {
    this.loading = LoadingWork.track(this.load());
  }

  /** The font of a choice, the same object every time. */
  static get(choice: FontChoice): Font {
    const key = `${choice.font}|${choice.weight}|${choice.italic}`;
    let font = Font.fonts.get(key);
    if (!font) Font.fonts.set(key, (font = new Font({ font: choice.font, weight: choice.weight, italic: choice.italic })));
    return font;
  }

  /** Whether a name is a file to load, and not the name of a font the device has. */
  static isFile(font: string): boolean {
    return /[/:]|\.(ttf|otf|woff2?)$/i.test(font);
  }

  /** Forgets every font, for when their files changed. Texts ask for theirs again. */
  static clear(): void {
    Font.fonts.clear();
    Font.families.clear();
  }

  /** A new frame: characters can be drawn again. Called by the render pipeline. */
  static beginFrame(): void {
    Font.spent = 0;
  }

  /** Waits for the font's file. */
  whenReady(): Promise<void> {
    return this.loading;
  }

  /**
   * A character, drawn into the atlas if it was not yet.
   * @param character One character (with its accents).
   * @returns Undefined when this frame drew enough already: ask again in the next one.
   */
  glyph(character: string): Glyph | undefined {
    const known = this.glyphs.get(character);
    if (known) return known;
    if (Font.spent > (ProgramQueue.spread ? LOADING_BUDGET : FRAME_BUDGET)) {
      LoadingWork.goesOn();
      return undefined;
    }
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

  /** How far the pen moves after a character. */
  advance(character: string): number {
    return this.glyphs.get(character)?.advance ?? Font.source.advance(this.css, character) / GLYPH_SIZE;
  }

  /** How much closer (or farther) two characters in a row are than alone. */
  kerning(a: string, b: string): number {
    const pair = a + '\u0000' + b;
    let k = this.kernings.get(pair);
    if (k === undefined) {
      k = Font.source.advance(this.css, a + b) / GLYPH_SIZE - this.advance(a) - this.advance(b);
      this.kernings.set(pair, k);
    }
    return k;
  }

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

  /** Loads a font file once, whatever the weights, and gives the name it got. */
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
