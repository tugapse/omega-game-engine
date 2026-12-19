/** The sky: its noise texture, what moves in it, and the parts its program has. */
import { mat3, vec3 } from 'gl-matrix';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { DirectionalLight, Scene, SkyboxMaterial, SkyboxShader, SkyMotion, SkyNoise, SunBehaviour } from '../src';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { SHADER_INCLUDES } from '../src/shaders/shader-includes';
import { fakeGl } from './fake-gl';

describe('the sky\'s noise', () => {
  const texels = SkyNoise.texels(), at = (x: number, y: number, z: number, corner: number) => texels[((z * 32 + (y & 31)) * 32 + (x & 31)) * 4 + corner];

  it('has in each texel the values of its neighbours, round the edges too', () => {
    for (const [x, y, z] of [[0, 0, 0], [5, 9, 3], [31, 31, 31], [31, 4, 12]])
      expect([1, 2, 3].map((c) => at(x, y, z, c))).toEqual([at(x + 1, y, z, 0), at(x, y + 1, z, 0), at(x + 1, y + 1, z, 0)]);
  });

  it('covers the whole range evenly', () => {
    const quarters = [0, 0, 0, 0];
    for (let i = 0; i < texels.length; i += 4) quarters[texels[i] >> 6]++;
    for (const q of quarters) expect(q / (texels.length / 4)).toBeCloseTo(0.25, 1);
  });
});

describe('what moves in the sky', () => {
  it('turns the stars without changing their shapes', () => {
    const turn = SkyMotion.starRotation(1000, 0.004);
    expect(mat3.determinant(turn)).toBeCloseTo(1, 5);
    for (const v of [[1, 0, 0], [0, 1, 0], [0.6, 0, 0.8]] as vec3[]) expect(vec3.length(vec3.transformMat3(vec3.create(), v, turn))).toBeCloseTo(1, 5);
  });

  it('brings the stars out and the sun\'s light down little by little', () => {
    expect([SkyMotion.starFade(0.1), SkyMotion.starFade(0), SkyMotion.starFade(-0.3)]).toEqual([0, 0, 1]);
    expect([SkyMotion.sunGlow(0.1), SkyMotion.sunGlow(0), SkyMotion.sunGlow(-0.3)]).toEqual([1, 1, 0]);
    for (let y = 0.2; y > -0.4; y -= 0.001) {
      expect(Math.abs(SkyMotion.starFade(y) - SkyMotion.starFade(y - 0.001))).toBeLessThan(0.02);
      expect(Math.abs(SkyMotion.sunGlow(y) - SkyMotion.sunGlow(y - 0.001))).toBeLessThan(0.02);
    }
  });

  it('moves the clouds where the wind goes, and the seed changes them', () => {
    const start = SkyMotion.cloudOffset(0, 0.1, 0, 10), later = SkyMotion.cloudOffset(10, 0.1, 0, 10);
    expect(later[0]).toBeLessThan(start[0]); // the pattern goes to +X
    expect(later[2]).toBeCloseTo(start[2], 5);
    expect(vec3.distance(start, SkyMotion.cloudOffset(0, 0.1, 0, 11))).toBeGreaterThan(1);
  });

  it('keeps the layers of the clouds within reason', () => {
    expect([0, 1, 10].map((r) => SkyMotion.cloudOctaves(r))).toEqual([3, 4, 8]);
  });

  it('lights the moon from the front when it is full, and from behind when it is new', () => {
    const way = vec3.normalize(vec3.create(), [0.3, 0.5, -0.8]);
    expect(vec3.dot(SkyMotion.moonLight(way, 0), way)).toBeCloseTo(1, 5);
    expect(vec3.dot(SkyMotion.moonLight(way, 0.5), way)).toBeCloseTo(-1, 5);
  });
});

describe('the sky\'s program', () => {
  it('has only the parts in use', () => {
    const shader = new SkyboxShader(fakeGl().gl, new SkyboxMaterial());
    const parts = () => (shader as unknown as { features: string[] }).features;
    expect(parts()).toEqual([]);
    shader.sun.useSun = shader.stars.useStars = true;
    expect(parts()).toEqual(['SUN', 'STARS']);
  });

  it('finds every piece it asks for', () => {
    const asked = EMBEDDED_SHADERS['assets/shaders/frag/skybox.frag'].match(/@INCLUDE_\w+/g)!;
    expect(asked.length).toBe(11);
    for (const line of asked) expect(EMBEDDED_SHADERS[SHADER_INCLUDES[line]], line).toBeTruthy();
  });
});

describe('a day', () => {
  it('changes the strength of the sun\'s and the moon\'s light without jumps', () => {
    const scene = new Scene(), light = new DirectionalLight('Sun'), moon = new DirectionalLight('Moon'), sun = new SunBehaviour();
    moon.tag = 'MoonLight';
    light.addBehaviour(sun);
    scene.addEntity(light);
    scene.addEntity(moon);
    scene.isRunning = true;
    sun.moon.useDirectionalLight = true;
    let last: number[] | null = null;
    for (let hour = 0; hour < 24; hour += 0.01) {
      sun.dayCycleSettings.timeOfDay.value = hour;
      sun.update(0);
      const now = [light.color.a, moon.color.a];
      if (last) now.forEach((v, i) => expect(Math.abs(v - last![i]), `${['sun', 'moon'][i]} at ${hour.toFixed(2)}`).toBeLessThan(0.06));
      last = now;
    }
  });
});
