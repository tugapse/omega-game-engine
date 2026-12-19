/** Text: distances, the atlas, where characters go, and the text in the world. */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { ATLAS_SIZE, Affine, DistanceField, Font, FontMeasures, GLYPH_SPREAD, GlyphAtlas, GlyphSlot, QUAD_FLOATS, QuadBatch, QuadKind, Scene, SceneEntity, TextBehaviour, TextBlock, TextLayout } from '../src';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { fakeGl } from './fake-gl';

/** Every character is half an em wide; "AV" are closer together. */
const font: FontMeasures = { ascent: 0.8, descent: 0.2, advance: () => 0.5, kerning: (a, b) => (a + b === 'AV' ? -0.1 : 0) };
const lay = (text: string, o: object = {}) => TextLayout.of(text, font, { size: 10, ...o });
const lineOf = (t: TextLayout, y: number) => t.glyphs.filter((g) => Math.abs(g.y - y) < 1e-6).map((g) => g.character).join('');
const linesOf = (t: TextLayout) => [...new Set(t.glyphs.map((g) => g.y))].map((y) => lineOf(t, y));

describe('distance field', () => {
  const square = (size: number, from: number, to: number) => {
    const c = new Uint8Array(size * size);
    for (let y = from; y < to; y++) for (let x = from; x < to; x++) c[y * size + x] = 255;
    return c;
  };

  it('grows inwards and fades outwards, a step per pixel', () => {
    const size = 32, d = DistanceField.from(square(size, 8, 24), size, size, 8), row = 16 * size;
    const step = 255 / 16;
    // Pixel centres are half a pixel from the edge.
    expect(d[row + 8]).toBeGreaterThan(127);
    expect(d[row + 7]).toBeLessThan(128);
    expect(d[row + 10] - d[row + 9]).toBeCloseTo(step, -1);
    expect(d[row + 6] - d[row + 5]).toBeCloseTo(step, -1);
    expect(d[0]).toBe(0);
  });

  it('puts the edge where a pixel is half covered', () => {
    const size = 16, c = square(size, 4, 12);
    for (let y = 4; y < 12; y++) c[y * size + 12] = 128;
    const d = DistanceField.from(c, size, size, 8);
    expect(Math.abs(d[8 * size + 12] - 128)).toBeLessThanOrEqual(1);
  });
});

describe('glyph atlas', () => {
  it('packs characters without overlap and opens pages as needed', () => {
    const atlas = new GlyphAtlas(), pixels = new Uint8Array(64 * 64).fill(9), slots: GlyphSlot[] = [];
    for (let i = 0; i < 500; i++) slots.push(atlas.add(pixels, 40 + (i % 24), 40 + ((i * 7) % 24))!);
    expect(atlas.pageCount).toBe(2);
    const overlap = (a: GlyphSlot, b: GlyphSlot) => a.page === b.page && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(slots.every((s) => s.x + s.width <= ATLAS_SIZE && s.y + s.height <= ATLAS_SIZE)).toBe(true);
    expect(slots.filter((a, i) => slots.some((b, j) => j > i && overlap(a, b)))).toEqual([]);
  });

  it('has the numbers the shader has', () => {
    const glsl = EMBEDDED_SHADERS['assets/shaders/quads/quad.frag'];
    expect(glsl).toContain(`#define ATLAS_SIZE ${ATLAS_SIZE}.0`);
    expect(glsl).toContain(`#define SPREAD ${GLYPH_SPREAD}.0`);
  });
});

describe('text layout', () => {
  it('measures and places characters, with kerning', () => {
    const t = lay('AVA');
    expect(t.glyphs.map((g) => g.x)).toEqual([0, 4, 9]);
    expect([t.width, t.height, t.glyphs[0].y]).toEqual([14, 10, 8]);
  });

  it('wraps at spaces, keeps new lines, and breaks a word only when it has to', () => {
    expect(linesOf(lay('one two three', { width: 40, wrap: true }))).toEqual(['one two', 'three']);
    expect(linesOf(lay('a\nb'))).toEqual(['a', 'b']);
    expect(lay('a\n\nb').lineCount).toBe(3);
    expect(linesOf(lay('abcdefgh', { width: 20, wrap: true }))).toEqual(['abcd', 'efgh']);
    expect(linesOf(lay('日本語文字', { width: 10, wrap: true }))).toEqual(['日本', '語文', '字']);
  });

  it('aligns each line in its box, without the space left at the end of a wrapped one', () => {
    const t = lay('aa bb', { width: 14, wrap: true, align: 'right' });
    expect(t.glyphs.map((g) => [g.character, g.x])).toEqual([['a', 4], ['a', 9], ['b', 4], ['b', 9]]);
    expect(lay('ab', { width: 30, align: 'center' }).glyphs[0].x).toBe(10);
    expect(lay('ab', { height: 30, verticalAlign: 'bottom' }).glyphs[0].y).toBe(28);
  });

  it('ends in dots what does not fit', () => {
    expect(linesOf(lay('abcdefgh', { width: 22, overflow: 'ellipsis' }))).toEqual(['abc…']);
    expect(linesOf(lay('aa bb cc', { width: 11, height: 20, wrap: true, overflow: 'ellipsis' }))).toEqual(['aa', 'b…']);
    expect(linesOf(lay('abc', { width: 22, overflow: 'ellipsis' }))).toEqual(['abc']);
  });

  it('shrinks to fit, down to a limit', () => {
    const t = lay('abcdefgh', { width: 20, height: 20, minSize: 2 });
    expect(t.size).toBeGreaterThan(4.9);
    expect(t.width).toBeLessThanOrEqual(20.001);
    expect(lay('abcdefgh', { width: 4, height: 20, minSize: 2 }).size).toBeCloseTo(2, 1);
  });

  it('keeps an accent with its letter', () => {
    expect(TextLayout.characters('ac\u0327a\u0303o')).toEqual(['a', 'c\u0327', 'a\u0303', 'o']);
  });

  it('knows where the pen is before each character', () => {
    const t = lay('abc');
    expect(t.caret(1).x).toBe(5);
    expect(t.caret(3).x).toBe(15);
    expect(lay('', { width: 20, align: 'center' }).caret(0).x).toBe(10);
  });
});

describe('affine', () => {
  it('undoes itself and turns about its pivot', () => {
    const m = Affine.about(50, 40, 90, 2, 1, 10, 5);
    expect(Affine.apply(m, 10, 5).map((v) => +v.toFixed(6))).toEqual([50, 40]);
    // Counterclockwise with y down: what was to the right goes up.
    expect(Affine.apply(m, 11, 5).map((v) => +v.toFixed(6))).toEqual([50, 38]);
    const p = Affine.apply(Affine.invert(m)!, ...Affine.apply(m, 3, 7));
    expect(p[0]).toBeCloseTo(3);
    expect(p[1]).toBeCloseTo(7);
    expect(Affine.invert([0, 0, 0, 1, 0, 0])).toBeNull();
  });
});

describe('quad batch', () => {
  it('starts a run only when the image changes', () => {
    const batch = new QuadBatch(), m = Affine.identity(), a = {}, b = {};
    const box = { width: 1, height: 1 }, image = { ...box, kind: QuadKind.Image };
    batch.add(box, m);
    batch.add(image, m, 1, undefined, a as WebGLTexture);
    batch.add(box, m);
    batch.add(image, m, 1, undefined, a as WebGLTexture);
    batch.add(image, m, 1, undefined, b as WebGLTexture);
    batch.add(box, m, 0);
    expect(batch.runs.map((r) => [r.texture, r.first, r.count])).toEqual([[a, 0, 4], [b, 4, 1]]);
  });

  it('grows', () => {
    const batch = new QuadBatch();
    for (let i = 0; i < 200; i++) batch.add({ x: i, width: 1, height: 1 }, Affine.identity());
    expect(batch.count).toBe(200);
    expect(batch.data[199 * QUAD_FLOATS + 4]).toBe(199);
  });
});

describe('text in the world', () => {
  const source = Font.source;
  afterEach(() => { Font.source = source; Font.clear(); });
  const useFake = () => {
    Font.source = {
      metrics: () => ({ ascent: 38.4, descent: 9.6 }),
      advance: (_f, text) => text.length * 24,
      draw: (_f, c) => (c === ' ' ? null : { left: 0, top: -30, width: 24, height: 30, coverage: new Uint8Array(720).fill(255) }),
    };
    Font.clear();
    Font.beginFrame();
  };
  const sign = () => {
    const { gl } = fakeGl(), scene = new Scene(), entity = new SceneEntity('Sign'), text = new TextBehaviour(gl);
    entity.addBehaviour(text);
    scene.addEntity(entity);
    return { text, gl };
  };

  it('is as big as its text, about the entity', async () => {
    useFake();
    const { text } = sign();
    Object.assign(text, { text: 'ab cd', size: 2, align: 'left', verticalAlign: 'top' });
    await Font.get(text).whenReady();
    for (let i = 0; i < 6; i++) { Font.beginFrame(); text.beforeRender(); }
    const xs = text.mesh.meshData.vertices.map((v) => v[0]), ys = text.mesh.meshData.vertices.map((v) => v[1]);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => +v.toFixed(5) + 0)).toEqual([0, 5, -2, 0]);
    expect(text.trianglesDrawn).toBe(8);
  });

  it('keeps the same quads until something changes', async () => {
    useFake();
    const { text } = sign();
    await Font.get(text).whenReady();
    const batch = (text as any)._batch as QuadBatch;
    // Characters wait for another frame when the machine is slow.
    for (let i = 0; i < 6; i++) { Font.beginFrame(); text.beforeRender(); }
    const { version } = batch;
    text.beforeRender();
    expect(batch.version).toBe(version);
    text.color.r = 0.5;
    text.beforeRender();
    expect(batch.version).toBe(version + 1);
  });

  it('draws the outlines, then the characters, over the shadow', async () => {
    useFake();
    const { text } = sign(), block = new TextBlock(), batch = new QuadBatch();
    Object.assign(text, { text: 'ab', outline: 0.02, shadow: true });
    await Font.get(text).whenReady();
    for (let i = 0; i < 6; i++) {
      Font.beginFrame();
      batch.clear();
      block.paint(batch, text, block.layout(text)!, { matrix: Affine.identity() });
    }
    expect(Array.from({ length: batch.count }, (_, i) => +(batch.data[i * QUAD_FLOATS + 29] > 0))).toEqual([1, 1, 1, 1, 0, 0]);
  });

  it('is saved and read back, without a mesh or a shader', () => {
    const { text, gl } = sign();
    Object.assign(text, { text: 'Olá', font: 'asset://f', size: 1.5, faceCamera: true });
    text.color.set(0.1, 0.2, 0.3, 1);
    const json = JSON.parse(JSON.stringify(text.toJsonObject()));
    expect([json.mesh, json.shader]).toEqual([undefined, undefined]);
    const read = new TextBehaviour(gl);
    read.fromJson(json);
    expect([read.text, read.font, read.size, read.faceCamera, read.className]).toEqual(['Olá', 'asset://f', 1.5, true, 'TextBehaviour']);
    expect(read.color.b).toBeCloseTo(0.3);
  });

  it('tells files from fonts of the device', () => {
    expect(['asset://1', 'fonts/a.ttf', 'a.woff2', 'Georgia', ''].map(Font.isFile)).toEqual([true, true, true, false, false]);
  });
});
