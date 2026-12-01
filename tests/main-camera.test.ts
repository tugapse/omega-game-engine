/** Which camera a scene's game looks through. */
import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, SceneEntity } from '../src';


function camera(name: string, options: Partial<Pick<Camera, 'isMain' | 'active' | 'targetTexture'>> = {}): Camera {
  const c = new Camera();
  c.name = name;
  Object.assign(c, options);
  return c;
}

describe('Camera.findMain', () => {
  it('is null without cameras', () => {
    expect(Camera.findMain([new SceneEntity('Box')])).toBeNull();
  });

  it('prefers the camera marked as main', () => {
    const a = camera('A');
    const b = camera('B', { isMain: true });
    expect(Camera.findMain([new SceneEntity('Box'), a, b])).toBe(b);
  });

  it('falls back to the first camera that draws to the screen', () => {
    const mirror = camera('Mirror', { targetTexture: 'mirror' });
    const a = camera('A');
    expect(Camera.findMain([mirror, a])).toBe(a);
  });

  it('skips inactive cameras, even a main one', () => {
    const off = camera('Off', { isMain: true, active: false });
    const a = camera('A');
    expect(Camera.findMain([off, a])).toBe(a);
  });

  it('saves and reads isMain', () => {
    const c = camera('A', { isMain: true });
    const copy = new Camera();
    copy.fromJson(c.toJsonObject());
    expect(copy.isMain).toBe(true);
    const plain = new Camera();
    plain.fromJson(camera('B').toJsonObject());
    expect(plain.isMain).toBe(false);
  });
});
