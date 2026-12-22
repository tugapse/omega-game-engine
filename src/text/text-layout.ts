// Where each character of a text goes: lines, wrapping, alignment, the dots of a
// text that does not fit. Numbers only, so it runs (and is tested) without a browser.

/**
 * @typedef {object} FontMeasures
 * @property {number} ascent - The ascent of the font in ems.
 * @property {number} descent - The descent of the font in ems.
 * @property {(character: string) => number} advance - Calculates the advance width of a character.
 * @property {(a: string, b: string) => number} kerning - Calculates the kerning adjustment between two characters.
 */

/**
 * @typedef {'left' | 'center' | 'right'} TextAlign
 */

/**
 * @typedef {'top' | 'middle' | 'bottom'} TextVerticalAlign
 */

/**
 * @typedef {'visible' | 'ellipsis'} TextOverflow
 */

/**
 * @typedef {object} TextLayoutOptions
 * @property {number} size - Size of the characters (an em).
 * @property {TextAlign} [align] - Horizontal alignment of the text.
 * @property {TextVerticalAlign} [verticalAlign] - Vertical alignment of the text.
 * @property {number} [width] - The box's width; if none, it's as wide as the text.
 * @property {number} [height] - The box's height; if none, it's as high as the text.
 * @property {boolean} [wrap] - If true, text will wrap at the box's edge.
 * @property {TextOverflow} [overflow] - How text exceeding the box is handled.
 * @property {number} [letterSpacing] - Extra space between characters, as a part of the size.
 * @property {number} [lineSpacing] - Distance between lines: 1 is the font's own.
 * @property {number} [minSize] - Shrinks the text down to this size until it fits its box (0: never).
 */

/**
 * @typedef {object} PlacedGlyph
 * @property {string} character - The character placed.
 * @property {number} x - The x-coordinate of the glyph.
 * @property {number} y - The y-coordinate of the glyph, measured down from the box's top left.
 * @property {number} index - The index of the character in the original text.
 */

/**
 * @typedef {object} Line
 * @property {string[]} characters - Array of characters in the line.
 * @property {number} start - The starting index of the line in the original text.
 * @property {number} width - The calculated width of the line.
 */

/**
 * @typedef {function(locale?: string, options?: { granularity: string }) => { segment(text: string): Iterable<{ segment: string }> }} Segmenter
 */
const SegmenterClass = (Intl as unknown as { Segmenter?: Segmenter }).Segmenter;
/** @type {Segmenter | null} */
const segmenter = SegmenterClass ? new SegmenterClass(undefined, { granularity: 'grapheme' }) : null;

/** Scripts written without spaces: a line can end after any of their characters. */
const UNSPACED = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;

/**
 * A text laid out.
 * This class calculates the precise placement (x, y coordinates) of every character
 * within a given text string based on font metrics and layout constraints.
 */
export class TextLayout {
  /** @type {PlacedGlyph[]} */
  readonly glyphs: PlacedGlyph[] = [];
  /** The size it ended with (smaller than asked when it was shrunk to fit). */
  size = 0;
  /** What the lines take. */
  width = 0;
  height = 0;
  lineCount = 0;
  /** Distance between baselines. */
  lineHeight = 0;
  /** The first line's top. */
  top = 0;

  /** A text's characters, each with its accents (`é` written as two codes is one). */
  /**
   * Splits the input text into an array of grapheme clusters (characters), respecting
   * complex characters like accented letters.
   * @param {string} text The input string.
   * @returns {string[]} An array of grapheme clusters.
   */
  static characters(text: string): string[] {
    // eslint-disable-next-line no-control-regex
    if (/^[\x00-\x7f]*$/.test(text)) return text.split('');
    return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
  }

  /**
   * Lays a text out.
   * @param {string} text The text; `\n` starts a new line.
   * @param {FontMeasures} font Its font metrics.
   * @param {TextLayoutOptions} o How to lay out the text.
   * @returns {TextLayout} A fully calculated TextLayout instance.
   */
  static of(text: string, font: FontMeasures, o: TextLayoutOptions): TextLayout {
    const characters = TextLayout.characters(text);
    if (!o.minSize || o.minSize >= o.size || !o.width || !o.height) return new TextLayout(characters, font, o, o.size);
    const fits = (size: number) => {
      const t = new TextLayout(characters, font, { ...o, overflow: 'visible' }, size);
      return t.width <= o.width! + 1e-3 && t.height <= o.height! + 1e-3;
    };
    if (fits(o.size)) return new TextLayout(characters, font, o, o.size);
    let low = o.minSize, high = o.size;
    for (let i = 0; i < 8; i++) {
      const middle = (low + high) / 2;
      if (fits(middle)) low = middle;
      else high = middle;
    }
    return new TextLayout(characters, font, o, low);
  }

  /**
   * Private constructor for TextLayout.
   * @param {string[]} characters - The array of characters to layout.
   * @param {FontMeasures} font - The font metrics used for measurement.
   * @param {TextLayoutOptions} o - The layout options.
   * @param {number} size - The final calculated size of the text.
   */
  private constructor(characters: string[], private readonly font: FontMeasures, private readonly o: TextLayoutOptions, size: number) {
    this.size = size;
    this.lineHeight = (font.ascent + font.descent) * size * (o.lineSpacing ?? 1);
    let lines = this.lines(characters);
    if (o.overflow === 'ellipsis') lines = this.cut(lines);
    this.lineCount = lines.length;
    this.width = lines.reduce((w, l) => Math.max(w, l.width), 0);
    // The last line does not need the space after it.
    this.height = (font.ascent + font.descent) * size + (lines.length - 1) * this.lineHeight;
    const free = (o.height ?? this.height) - this.height;
    this.top = o.verticalAlign === 'middle' ? free / 2 : o.verticalAlign === 'bottom' ? free : 0;
    lines.forEach((line, i) => this.place(line, this.top + font.ascent * size + i * this.lineHeight));
  }

  /**
   * Calculates the caret position (cursor location) at a specific character index.
   * @param {number} index The index of the character to find the caret position before.
   * @returns {{x: number, y: number}} The coordinates of the caret.
   */
  caret(index: number): { x: number; y: number } {
    const at = this.glyphs.find((g) => g.index >= index);
    const line = this.font.ascent * this.size;
    if (at) return { x: at.x, y: at.y - line };
    const last = this.glyphs[this.glyphs.length - 1];
    if (last) return { x: last.x + this.step(last.character, undefined), y: last.y - line };
    const box = this.o.width ?? 0;
    return { x: this.o.align === 'center' ? box / 2 : this.o.align === 'right' ? box : 0, y: this.top };
  }

  /**
   * Calculates the horizontal step (advance + kerning + spacing) between two characters.
   * @param {string} character The current character.
   * @param {string | undefined} next The next character in the sequence.
   * @returns {number} The calculated step width.
   */
  private step(character: string, next: string | undefined): number {
    const k = next === undefined ? 0 : this.font.kerning(character, next);
    return (this.font.advance(character) + k + (this.o.letterSpacing ?? 0)) * this.size;
  }

  /**
   * Measures the total width of a sequence of characters.
   * @param {string[]} characters The array of characters to measure.
   * @returns {number} The total measured width.
   */
  private measure(characters: string[]): number {
    let width = 0;
    for (let i = 0; i < characters.length; i++) width += this.step(characters[i], characters[i + 1]);
    // Letter spacing goes between characters, not after the last.
    return characters.length ? width - (this.o.letterSpacing ?? 0) * this.size : 0;
  }

  /**
   * Determines how the input characters should be broken into lines based on wrapping and width constraints.
   * @param {string[]} characters The array of characters.
   * @returns {Line[]} An array of Line objects.
   */
  private lines(characters: string[]): Line[] {
    const lines: Line[] = [], limit = this.o.wrap && this.o.width ? this.o.width + 1e-3 : Infinity;
    let start = 0, lastBreak = -1, width = 0;
    const end = (to: number, next: number) => {
      let until = to;
      // Spaces at a wrapped line's end do not count for its alignment.
      if (next !== to + 1 || characters[to] !== '\n') while (until > start && characters[until - 1] === ' ') until--;
      const own = characters.slice(start, until);
      lines.push({ characters: own, start: start, width: this.measure(own) });
      start = next;
      lastBreak = -1;
      width = 0;
    };
    for (let i = 0; i < characters.length; i++) {
      const c = characters[i];
      if (c === '\n') {
        end(i, i + 1);
        continue;
      }
      width += this.step(c, undefined) + (i > start ? this.font.kerning(characters[i - 1], c) * this.size : 0);
      if (c === ' ') {
        lastBreak = i + 1;
        continue;
      }
      if (width > limit && i > start) {
        const at = lastBreak > start ? lastBreak : i;
        end(at, at);
        // What was carried over is measured again.
        width = this.measure(characters.slice(start, i + 1));
      }
      if (c === '-' || UNSPACED.test(c)) lastBreak = i + 1;
    }
    end(characters.length, characters.length);
    return lines;
  }

  /**
   * Truncates lines that exceed the specified height, appending ellipsis (...) to the last visible line.
   * @param {Line[]} lines The lines generated by the lines() method.
   * @returns {Line[]} The truncated and adjusted lines.
   */
  private cut(lines: Line[]): Line[] {
    const { width, height } = this.o;
    const own = (this.font.ascent + this.font.descent) * this.size;
    const room = height ? Math.max(1, Math.floor((height - own) / this.lineHeight + 1 + 1e-3)) : Infinity;
    const kept = lines.slice(0, room);
    return kept.map((line, i) => {
      const missing = i === kept.length - 1 && lines.length > kept.length;
      if (!missing && (!width || line.width <= width + 1e-3)) return line;
      const characters = line.characters.slice();
      while (characters.length && this.measure([...characters, '...']) > (width ?? Infinity)) characters.pop();
      while (characters[characters.length - 1] === ' ') characters.pop();
      characters.push('...');
      return { characters, start: line.start, width: this.measure(characters) };
    });
  }

  /**
   * Places the characters of a single line onto the glyph array at the correct horizontal and vertical positions.
   * @param {Line} line The line data to place.
   * @param {number} y The baseline y-coordinate for this line.
   */
  private place(line: Line, y: number): void {
    const free = (this.o.width ?? this.width) - line.width;
    let x = this.o.align === 'center' ? free / 2 : this.o.align === 'right' ? free : 0;
    line.characters.forEach((character, i) => {
      this.glyphs.push({ character, x, y, index: line.start + i });
      x += this.step(character, line.characters[i + 1]);
    });
  }
}