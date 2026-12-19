// Where each character of a text goes: lines, wrapping, alignment, the dots of a
// text that does not fit. Numbers only, so it runs (and is tested) without a browser.

/** What the layout needs to know of a font, in ems. */
export interface FontMeasures {
  ascent: number;
  descent: number;
  advance(character: string): number;
  kerning(a: string, b: string): number;
}

export type TextAlign = 'left' | 'center' | 'right';
export type TextVerticalAlign = 'top' | 'middle' | 'bottom';
/** What a text too long for its box does: go over its edges, or end in dots. */
export type TextOverflow = 'visible' | 'ellipsis';

export interface TextLayoutOptions {
  /** Size of the characters (an em). */
  size: number;
  align?: TextAlign;
  verticalAlign?: TextVerticalAlign;
  /** The box's width; none: as wide as the text. */
  width?: number;
  /** The box's height; none: as high as the text. */
  height?: number;
  /** Goes on in the next line at the box's edge. */
  wrap?: boolean;
  overflow?: TextOverflow;
  /** Extra space between characters, as a part of the size. */
  letterSpacing?: number;
  /** Distance between lines: 1 is the font's own. */
  lineSpacing?: number;
  /** Shrinks the text down to this size until it fits its box (0: never). */
  minSize?: number;
}

/** A character in its place: the pen's, on the baseline, y down from the box's top left. */
export interface PlacedGlyph {
  character: string;
  x: number;
  y: number;
  /** Which character of the text it is. */
  index: number;
}

interface Line { characters: string[]; start: number; width: number }

type Segmenter = new (locale?: string, options?: { granularity: string }) => { segment(text: string): Iterable<{ segment: string }> };
const SegmenterClass = (Intl as unknown as { Segmenter?: Segmenter }).Segmenter;
const segmenter = SegmenterClass ? new SegmenterClass(undefined, { granularity: 'grapheme' }) : null;

/** Scripts written without spaces: a line can end after any of their characters. */
const UNSPACED = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;

/** A text laid out. */
export class TextLayout {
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
  static characters(text: string): string[] {
    // eslint-disable-next-line no-control-regex
    if (/^[\x00-\x7f]*$/.test(text)) return text.split('');
    return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
  }

  /**
   * Lays a text out.
   * @param text The text; `\n` starts a new line.
   * @param font Its font.
   * @param o How.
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

  /** Where the pen is before a character of the text (its length: after the last one). */
  caret(index: number): { x: number; y: number } {
    const at = this.glyphs.find((g) => g.index >= index);
    const line = this.font.ascent * this.size;
    if (at) return { x: at.x, y: at.y - line };
    const last = this.glyphs[this.glyphs.length - 1];
    if (last) return { x: last.x + this.step(last.character, undefined), y: last.y - line };
    const box = this.o.width ?? 0;
    return { x: this.o.align === 'center' ? box / 2 : this.o.align === 'right' ? box : 0, y: this.top };
  }

  private step(character: string, next: string | undefined): number {
    const k = next === undefined ? 0 : this.font.kerning(character, next);
    return (this.font.advance(character) + k + (this.o.letterSpacing ?? 0)) * this.size;
  }

  private measure(characters: string[]): number {
    let width = 0;
    for (let i = 0; i < characters.length; i++) width += this.step(characters[i], characters[i + 1]);
    // Letter spacing goes between characters, not after the last.
    return characters.length ? width - (this.o.letterSpacing ?? 0) * this.size : 0;
  }

  private lines(characters: string[]): Line[] {
    const lines: Line[] = [], limit = this.o.wrap && this.o.width ? this.o.width + 1e-3 : Infinity;
    let start = 0, lastBreak = -1, width = 0;
    const end = (to: number, next: number) => {
      let until = to;
      // Spaces at a wrapped line's end do not count for its alignment.
      if (next !== to + 1 || characters[to] !== '\n') while (until > start && characters[until - 1] === ' ') until--;
      const own = characters.slice(start, until);
      lines.push({ characters: own, start, width: this.measure(own) });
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

  /** Leaves out the lines that do not fit, and ends in dots what was cut. */
  private cut(lines: Line[]): Line[] {
    const { width, height } = this.o;
    const own = (this.font.ascent + this.font.descent) * this.size;
    const room = height ? Math.max(1, Math.floor((height - own) / this.lineHeight + 1 + 1e-3)) : Infinity;
    const kept = lines.slice(0, room);
    return kept.map((line, i) => {
      const missing = i === kept.length - 1 && lines.length > kept.length;
      if (!missing && (!width || line.width <= width + 1e-3)) return line;
      const characters = line.characters.slice();
      while (characters.length && this.measure([...characters, '…']) > (width ?? Infinity)) characters.pop();
      while (characters[characters.length - 1] === ' ') characters.pop();
      characters.push('…');
      return { characters, start: line.start, width: this.measure(characters) };
    });
  }

  private place(line: Line, y: number): void {
    const free = (this.o.width ?? this.width) - line.width;
    let x = this.o.align === 'center' ? free / 2 : this.o.align === 'right' ? free : 0;
    line.characters.forEach((character, i) => {
      this.glyphs.push({ character, x, y, index: line.start + i });
      x += this.step(character, line.characters[i + 1]);
    });
  }
}
