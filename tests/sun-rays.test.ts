/** The rays of the sun: when there are any, and where they come from. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, SkyboxMaterial, SkyboxShader, SunRays, SunRaysEffect } from '../src';
import { fakeGl } from './fake-gl';

function camera(): Camera {
  const made = new Camera();
  Object.assign(made, { fieldOfView: 60, nearPlane: 0.3, farPlane: 1000, aspectRatio: 1 });
  made.transform.setLocalPosition(50, 5, -20);
  made.transform.lookAt([50, 5, -120]);
  made.transform.updateMatrices();
  made.updateProjectionMatrix();
  made.updateViewMatrix();
  return made;
}
const rays = (towards: number[], strength = 1): SunRays => ({ towards, light: [1, 1, 1], strength });

describe('the rays of the sun', () => {
  it('come from where it is on the screen', () => {
    const view = camera(), middle = SunRaysEffect.onScreen([0, 0, -1], view)!, above = SunRaysEffect.onScreen([0, 0.3, -1], view)!;
    expect(middle[0]).toBeCloseTo(0, 4);
    expect(middle[1]).toBeCloseTo(0, 4);
    expect(above[1]).toBeGreaterThan(0.2);
    expect(SunRaysEffect.onScreen([0, 0, 1], view)).toBeNull();
  });

  it('are drawn only with the sun up and in front', () => {
    const effect = new SunRaysEffect(), view = camera();
    expect(effect.find(rays([0, 0.3, -0.95]), view)).toBe(true);
    expect(effect.find(rays([0, 0.3, 0.95]), view)).toBe(false);
    expect(effect.find(rays([0.95, 0.3, -0.1]), view)).toBe(false);
    expect(effect.find(rays([0, -0.2, -0.97]), view)).toBe(false);
    expect(effect.find(rays([0, 0.3, -0.95], 0), view)).toBe(false);
    expect(effect.find(null, view)).toBe(false);
  });

  it('are of skies with an atmosphere and a sun', () => {
    const material = new SkyboxMaterial(), shader = new SkyboxShader(fakeGl().gl, material);
    shader.sun.useSun = true;
    shader.sun.rays = 0.5;
    expect(shader.sunRays).toBeNull();
    material.atmosphere = true;
    expect(shader.sunRays?.strength).toBe(0.5);
    shader.sun.rays = 0;
    expect(shader.sunRays).toBeNull();
  });
});
