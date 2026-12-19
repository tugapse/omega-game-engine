/** The shadow of the clouds on the ground. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { CloudShadowMap } from '../src';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { withIncludes } from '../src/shaders/shader-includes';
import { ShaderSources } from '../src/shaders/shader-sources';

type Vec4 = [number, number, number, number];
const SHAPE: Vec4 = [0.07, 0.5, 1, 0.4], NOON = [0, 1, 0], EYE = [0, 2, 0];

/** A map that counts its drawings. */
function map() {
  const made = new CloudShadowMap({} as WebGL2RenderingContext), draw = vi.fn();
  (made as any).draw = draw;
  return { draw, update: (move: Vec4, eye = EYE, sun = NOON, shape = SHAPE, shadows = 0.8) => made.update({} as WebGLTexture, eye, sun, shadows, shape, move) };
}

describe('the shadow of the clouds', () => {
  it('goes with the sun, and is not drawn when there is none', () => {
    expect(CloudShadowMap.strength(1, 0.8)).toBeCloseTo(0.8, 5);
    expect(CloudShadowMap.strength(0, 0.8)).toBe(0);
    const { draw, update } = map();
    expect(update([0, 0, 0, 0], EYE, [1, 0, 0])).toBeNull();
    expect(update([0, 0, 0, 0], EYE, NOON, SHAPE, 0)).toBeNull();
    expect(draw).not.toHaveBeenCalled();
  });

  it('falls away from the sun, and no further than a limit', () => {
    expect(CloudShadowMap.slope([0.6, 0.8, 0])[0]).toBeCloseTo(0.75, 5);
    expect(CloudShadowMap.slope([1, 0, 0])[0]).toBeCloseTo(5, 5);
  });

  it('slides with the wind, and is drawn again only when it has to be', () => {
    const { draw, update } = map(), first = update([0, 0, 0, 0])!, second = update([0.1, 0, 0, 0])!;
    expect(draw).toHaveBeenCalledTimes(1);
    expect(second.place[0] - first.place[0]).toBeCloseTo(-100, 5);
    update([0.1, 0, 0.01, 0]);
    expect(draw).toHaveBeenCalledTimes(2);
    update([0.1, 0, 0.01, 0], [3000, 2, 0]);
    expect(draw).toHaveBeenCalledTimes(3);
    update([0.1, 0, 0.01, 0], [3000, 2, 0], NOON, [0.07, 0.9, 1, 0.4]);
    expect(draw).toHaveBeenCalledTimes(4);
  });

  it('stays around the camera, also up a mountain with a low sun', () => {
    const { update } = map(), { place } = update([5, -3, 0, 0], [700, 400, -900], [0.6, 0.8, 0])!;
    // Height 0 along the sun's way through the camera.
    expect(Math.abs(place[0] - (700 - 300))).toBeLessThan(17);
    expect(Math.abs(place[1] + 900)).toBeLessThan(17);
  });

  it('every lit shader has it, with the sky pictures declared once', () => {
    for (const uri of [ShaderSources.frag.terrain, ShaderSources.frag.default_lit, ShaderSources.frag.water]) {
      const source = withIncludes(EMBEDDED_SHADERS[uri]);
      expect(source).toContain('float cloudShadowAt(');
      expect(source.split('#ifndef SKY_PICTURES').length).toBe(3);
      expect(source).not.toContain('@INCLUDE_');
    }
  });
});
