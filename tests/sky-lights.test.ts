/** Where the sky's sun and moon are, and what of a sky is saved. */
import { vec3 } from 'gl-matrix';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Color, SkyboxMaterial, SkyboxShader, SkySettings, SunPath } from '../src';
import { fakeGl } from './fake-gl';

const shader = () => new SkyboxShader(fakeGl().gl, new SkyboxMaterial());

describe('the way of the sun and the moon', () => {
  it('the sun rises at 6, is highest at 12 and sets at 18', () => {
    expect(SunPath.sun(6, 0.7)[1]).toBeCloseTo(0, 5);
    expect(SunPath.sun(12, 0.7)[1]).toBeCloseTo(0.7, 5);
    expect(SunPath.sun(18, 0.7)[1]).toBeCloseTo(0, 5);
    for (const hour of [0, 5, 13.3]) expect(vec3.length(SunPath.sun(hour, 0.7))).toBeCloseTo(1, 5);
  });

  it('a full moon is across from the sun, and a new one beside it', () => {
    const sun = SunPath.sun(20, 0.7);
    expect(SunPath.moonLit(SunPath.moon(20, 0.7, 0), sun)).toBeCloseTo(1, 5);
    expect(SunPath.moonLit(SunPath.moon(20, 0.7, 0.5), sun)).toBeCloseTo(0, 5);
    expect(SunPath.moonLit(SunPath.moon(20, 0.7, 0.75), sun)).toBeCloseTo(0.5, 5);
  });

  it('a first quarter is up in the evening and a last one in the morning', () => {
    expect(SunPath.moon(18, 0.7, 0.75)[1]).toBeGreaterThan(0.6);
    expect(SunPath.moon(6, 0.7, 0.25)[1]).toBeGreaterThan(0.6);
  });

  it('a full moon is lit in its middle, and a new one behind', () => {
    const moon = vec3.fromValues(0, 1, 0);
    expect(vec3.dot(SunPath.moonLight(moon, [0, -1, 0]), moon)).toBeCloseTo(1, 5);
    expect(vec3.dot(SunPath.moonLight(moon, [0, 1, 0]), moon)).toBeCloseTo(-1, 5);
  });
});

describe('a sky saved without a SunBehaviour', () => {
  it('comes back as it was', () => {
    const sky = shader(), read = shader();
    sky.clouds.useClouds = sky.stars.useStars = true;
    sky.clouds.wheatherCondition = 0.8;
    sky.clouds.edgeSoftness = 0.25;
    sky.moon.moonDirection.set(0, 0.6, 0.8);
    sky.moon.moonColor = new Color(1, 0.5, 0.25, 1);
    SkySettings.read(read, JSON.parse(JSON.stringify(SkySettings.toJson(sky))));
    expect(SkySettings.toJson(read)).toEqual(SkySettings.toJson(sky));
    expect([read.clouds.useClouds, read.clouds.wheatherCondition, read.clouds.edgeSoftness, +read.moon.moonDirection.y.toFixed(3)]).toEqual([true, 0.8, 0.25, 0.6]);
  });

  it('keeps its defaults for what an older scene did not save, or saved wrongly', () => {
    const sky = shader(), plain = SkySettings.toJson(shader());
    SkySettings.read(sky, undefined);
    SkySettings.read(sky, { clouds: { useClouds: 'yes', unknown: 1 }, stars: null } as never);
    expect(SkySettings.toJson(sky)).toEqual(plain);
  });
});
