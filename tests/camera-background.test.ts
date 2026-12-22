/** A camera's own background and sky switch (2D views). */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, RenderPipeline } from '../src';

describe('Camera background', () => {
  it('saves and reads the sky switch and the background', () => {
    const camera = new Camera('c');
    camera.drawSkybox = false;
    camera.background = [0.2, 0.3, 0.4, 1];
    const copy = new Camera('d');
    copy.fromJson(camera.toJsonObject());
    expect(copy.drawSkybox).toBe(false);
    expect(copy.background).toEqual([0.2, 0.3, 0.4, 1]);
    const plain = new Camera('e');
    plain.fromJson(new Camera('f').toJsonObject());
    expect(plain.drawSkybox).toBe(true);
    expect(plain.background).toBeNull();
  });

  it('clears to its background made linear, or to the canvas colour', () => {
    const canvas = Float32Array.of(0.1, 0.1, 0.1, 1);
    const camera = new Camera('c');
    expect(RenderPipeline.clearFor(camera, canvas)).toBe(canvas);
    camera.background = [0.5, 1, 0, 0.5];
    const clear = Array.from(RenderPipeline.clearFor(camera, canvas));
    expect(clear[0]).toBeCloseTo(Math.pow(0.5, 2.2), 5);
    expect(clear.slice(1)).toEqual([1, 0, 0.5]);
  });
});
