/** The sky's atmosphere: what it makes of the sun's light, and the skies that have one. */
import { vec3 } from 'gl-matrix';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Air, AIR_HEIGHT, AIR_WIDTH, Atmosphere, AtmosphereOptions, CloudColoring, Color, DirectionalLight, FogSkies, MeshRendererBehaviour, Scene, SceneEntity, SceneFog, SkyboxMaterial, SkyboxRenderer, SkyboxShader, SkyMotion, SunBehaviour } from '../src';
import { fakeGl } from './fake-gl';
import { giveProgram } from './give-program';

const CLEAR: AtmosphereOptions = { turbidity: 2, density: 1, altitude: 200, ground: [0.2, 0.2, 0.2] };
const at = (sunUp: number, options = CLEAR) => { const a = new Atmosphere(); a.update(sunUp, options); return a; };
const texel = (a: Atmosphere, x: number, y: number) => [...a.texels.slice((y * AIR_WIDTH + x) * 4, (y * AIR_WIDTH + x) * 4 + 3)];
const UP = AIR_HEIGHT - 1, HORIZON = AIR_HEIGHT / 2 + 3;

describe('the air', () => {
  it('lets less blue through the lower the sun is, and nothing from under the ground', () => {
    const air = new Air(CLEAR), high = air.sunlight(0, 1), low = air.sunlight(0, 0.05);
    expect(high[2] / high[0]).toBeGreaterThan(0.6);
    expect(low[2] / low[0]).toBeLessThan(0.2);
    expect(air.sunlight(0, -0.2)).toEqual([0, 0, 0]);
    for (const c of [...high, ...low]) { expect(c).toBeGreaterThan(0); expect(c).toBeLessThan(1); }
  });

  it('spreads all the light the haze gets, most of it forwards', () => {
    let sum = 0;
    for (let i = 0; i < 4000; i++) sum += (Air.hazePhase(-1 + (2 * (i + 0.5)) / 4000) * 2 * Math.PI * 2) / 4000;
    expect(sum).toBeCloseTo(1, 2);
    expect(Air.hazePhase(1)).toBeGreaterThan(Air.hazePhase(0) * 20);
  });
});

describe('the sky of an atmosphere', () => {
  it('is blue at noon, and paler at the horizon', () => {
    const noon = at(0.8), [r, , b] = texel(noon, 16, UP), low = texel(noon, 16, HORIZON);
    expect(b).toBeGreaterThan(r * 3);
    expect(low[0]).toBeGreaterThan(r * 3);
    expect(low[2] / low[0]).toBeLessThan(b / r);
  });

  it('is red at sunset, more so on the sun\'s side', () => {
    const sunset = at(0.01), near = texel(sunset, 0, HORIZON), far = texel(sunset, AIR_WIDTH - 1, HORIZON);
    expect(near[0]).toBeGreaterThan(near[2] * 3);
    expect(near[0]).toBeGreaterThan(far[0] * 1.5);
  });

  it('goes dark after the sun, without jumps', () => {
    const air = new Atmosphere();
    let last = Infinity;
    for (let up = 0.3; up > -0.35; up -= 0.001) {
      air.update(up, CLEAR);
      const [r] = air.horizon;
      expect(r).toBeGreaterThanOrEqual(0);
      if (last < Infinity) expect(Math.abs(r - last)).toBeLessThan(0.015);
      last = r;
    }
    expect(last).toBeLessThan(0.001);
  }, 30_000); // Slow when the whole suite runs in parallel.

  it('has no value that is not a number, at any height of the sun or of the place', () => {
    for (const up of [1, 0.3, 0, -0.1, -1]) for (const altitude of [0, 50000]) for (const turbidity of [0, 20])
      expect(at(up, { ...CLEAR, altitude, turbidity }).texels.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    expect(at(0.5, { ...CLEAR, density: 0, turbidity: 0 }).texels.every(Number.isFinite)).toBe(true);
  });

  it('is made again only when something changed', () => {
    const air = at(0.5);
    air.update(0.5001, CLEAR);
    expect(air.version).toBe(1);
    air.update(0.51, CLEAR);
    expect(air.version).toBe(2);
    air.update(0.51, { ...CLEAR, turbidity: 5 });
    air.update(0.51, { ...CLEAR, turbidity: 5, altitude: 3000 });
    expect(air.version).toBe(4);
  });

  it('gives the ground a white sun overhead and a weak red one at the horizon', () => {
    const air = at(0.5), noon = air.sunlight(1), low = air.sunlight(0.03);
    expect(noon.strength).toBeCloseTo(1, 2);
    expect(noon.color[0]).toBeCloseTo(1, 5);
    expect(low.strength).toBeLessThan(0.5);
    expect(low.color[2]).toBeLessThan(0.1);
    expect(air.sunlight(-0.1).strength).toBe(0);
  });
});

describe('clouds', () => {
  const DAY = [0.6, 0.7, 0.8], WHITE = [1, 1, 1], HIGH = [0, 1, 0];

  it('keep the colours they had under a plain sky', () => {
    const { light, shade } = CloudColoring.plain([0.8, 0.8, 0.8], [1, 0.5, 0], 0);
    expect(light.map((v) => +v.toFixed(3))).toEqual([1, 0.85, 0.7]);
    expect(shade.map((v) => +v.toFixed(3))).toEqual([0.64, 0.64, 0.64]);
  });

  it('are darker in a storm, in the light and out of it', () => {
    const fair = CloudColoring.lit(DAY, WHITE, 0.4), storm = CloudColoring.lit(DAY, WHITE, 1);
    expect(fair.light[0]).toBeGreaterThan(storm.light[0] * 2);
    expect(fair.shade[0]).toBeGreaterThan(storm.shade[0] * 1.5);
  });

  it('keep the sun after the ground has lost it, and turn red', () => {
    const air = at(-0.02), [r, , b] = air.cloudLight(-0.02);
    expect(air.sunlight(-0.04).strength).toBe(0);
    expect(r).toBeGreaterThan(0.1);
    expect(r).toBeGreaterThan(b * 5);
    expect(Math.max(...air.cloudLight(-0.1))).toBeLessThan(0.001);
  });

  it('go from the sun\'s light to the moon\'s when there is neither', () => {
    const light: [number, number, number] = [0.5, 0.2, 0.1];
    expect(CloudColoring.source([0, 0.2, 1], light, HIGH, WHITE)).toEqual({ towards: [0, 0.2, 1], light });
    expect(CloudColoring.source([0, -0.1, 1], light, HIGH, WHITE)).toEqual({ towards: HIGH, light: [0, 0, 0] });
    expect(CloudColoring.source([0, -0.5, 1], light, HIGH, WHITE).light[0]).toBeGreaterThan(0.05);
    expect(CloudColoring.source([0, -0.5, 1], light, null, WHITE).light).toEqual([0, 0, 0]);
  });

  it('cover more the worse the weather, and go where the wind does', () => {
    const cover = (weather: number, sparsity = 0) => SkyMotion.cloudShape(0.05, weather, sparsity, 1, 1)[1];
    expect(cover(1)).toBeCloseTo(1, 5);
    expect(cover(0.2)).toBeLessThan(cover(0.6));
    expect(cover(1, 1)).toBe(0);
    const [x0, z0] = SkyMotion.cloudDrift(0, 0.01, 90, 10), [x1, z1] = SkyMotion.cloudDrift(100, 0.01, 90, 10);
    // What is over a place comes from where the wind does.
    expect(x1 - x0).toBeCloseTo(0, 5);
    expect(z1 - z0).toBeCloseTo(-1, 5);
  });
});

describe('a sky with an atmosphere', () => {
  it('is saved, and is off in skies saved before it', async () => {
    const material = new SkyboxMaterial();
    expect(material.atmosphere).toBe(false);
    material.atmosphere = true;
    material.turbidity.value = 7;
    material.airColor = new Color(1, 0.5, 0.2);
    const json = { ...JSON.parse(JSON.stringify(material.toJsonObject())), mainTex: undefined }, read = new SkyboxMaterial();
    await read.fromJson(json);
    expect([read.atmosphere, read.turbidity.value, +read.airColor.g.toFixed(2)]).toEqual([true, 7, 0.5]);
    for (const key of ['atmosphere', 'turbidity', 'airDensity', 'airColor', 'skyBrightness', 'nightColor', 'altitude']) delete json[key];
    const old = new SkyboxMaterial();
    await old.fromJson(json);
    expect([old.atmosphere, old.turbidity.value]).toEqual([false, 2]);
  });

  const build = (atmosphere: boolean) => {
    const { gl } = fakeGl(), shader = new SkyboxShader(gl, new SkyboxMaterial());
    shader.material.atmosphere = atmosphere;
    class PlainSky extends SkyboxRenderer { protected override async createDefaultSkybox(): Promise<void> { this.shader = shader; } }
    const scene = new Scene(), sky = new SceneEntity('Sky'), light = new DirectionalLight('Sun'), sun = new SunBehaviour();
    sky.addBehaviour(new PlainSky(gl));
    scene.addEntity(sky);
    light.addBehaviour(sun);
    scene.addEntity(light);
    return { scene, light, sun, shader };
  };

  it('gives its colours to the sun\'s light and to the fog', () => {
    const { scene, light, sun, shader } = build(true);
    sun.dayCycleSettings.timeOfDay.value = 17.7;
    sun.update(0);
    expect(shader.followsSunBehaviour).toBe(true);
    expect(light.color.b).toBeLessThan(light.color.r * 0.4);
    expect(scene.sceneFog.color.r).toBeGreaterThan(scene.sceneFog.color.b);
    sun.sun.colorFromSky = false;
    sun.update(0);
    expect(light.color.b).toBeGreaterThan(0.3);
  });

  it('moves the sun and the moon, and leaves the rest of the sky as it is set', () => {
    const { scene, sun, shader } = build(true);
    Object.assign(shader.clouds, { useClouds: true, wheatherCondition: 0.8 });
    Object.assign(shader.moon, { moonPhase: 0.75, size: 7 });
    const { moonColor } = shader.moon;
    sun.dayCycleSettings.timeOfDay.value = 18;
    sun.update(1);
    expect(shader.moon.moonPhase).toBe(0.75); // it waits for the game
    expect(shader.moon.moonDirection.y).toBeGreaterThan(0.6);
    scene.isRunning = true;
    sun.moon.phaseSpeed = 30;
    sun.update(1);
    expect(shader.moon.moonPhase).toBeCloseTo(0.05, 5);
    expect([shader.clouds.useClouds, shader.clouds.wheatherCondition, shader.stars.useStars, shader.moon.size]).toEqual([true, 0.8, false, 7]);
    expect(shader.moon.moonColor).toBe(moonColor);
  });

  it('is saved without the sky, and finds it again in a scene that was saved with a copy', () => {
    const { sun } = build(true), { sun: read, shader } = build(true);
    sun.update(0);
    const json = JSON.parse(JSON.stringify(sun.toJsonObject()));
    expect(Object.keys(json)).not.toContain('_skyboxRenderer');
    const fresh = new SunBehaviour();
    fresh.fromJson({ ...json, _skyboxRenderer: { className: 'SkyboxRenderer' }, clouds: { show: true } });
    expect(Object.keys(fresh)).not.toContain('clouds');
    const { parent } = read;
    parent.removeBehaviour(read);
    parent.addBehaviour(fresh);
    fresh.dayCycleSettings.timeOfDay.value = 12;
    fresh.update(0);
    expect(shader.sun.sunDirection.y).toBeCloseTo(0.725, 3);
  });

  it('leaves skies of plain colours as they were', () => {
    const { scene, sun, shader } = build(false);
    sun.dayCycleSettings.timeOfDay.value = 12;
    sun.update(0);
    expect(scene.sceneFog.color.r).toBeCloseTo(0.86, 2);
    expect(shader.material.color.g).toBeCloseTo(0.81, 2);
  });

  it('puts the sun where the directional light comes from when there is no SunBehaviour', () => {
    const { gl } = fakeGl(), shader = new SkyboxShader(gl, new SkyboxMaterial());
    giveProgram(shader);
    shader.material.atmosphere = true;
    class PlainSky extends SkyboxRenderer {
      protected override async createDefaultSkybox(): Promise<void> { this.shader = shader; }
      override setCameraMatrices(): void {}
    }
    const scene = new Scene(), sky = new SceneEntity('Sky'), light = new DirectionalLight('Sun'), renderer = new PlainSky(gl);
    sky.addBehaviour(renderer);
    scene.addEntity(sky);
    scene.addEntity(light);
    light.transform.setLocalRotation(-30, 40, 0);
    const upload = vi.spyOn(MeshRendererBehaviour.prototype, 'setShaderVariables').mockImplementation(() => {});
    renderer.setShaderVariables();
    upload.mockRestore();
    const way = vec3.normalize(vec3.create(), vec3.negate(vec3.create(), light.direction)), { sunDirection: d } = shader.sun;
    expect(shader.sun.useSun).toBe(true);
    [d.x, d.y, d.z].forEach((v, i) => expect(v).toBeCloseTo(way[i], 5));
  });
});

describe('the fog of a sky with an atmosphere', () => {
  const sky = { sun: [0, 1, 0], tint: [1, 1, 1] as [number, number, number], night: [0, 0, 0] as [number, number, number] };

  it('takes the sky\'s colour unless it is told not to, or there is none', () => {
    const fog = new SceneFog();
    expect(FogSkies.of(fog)).toBeNull();
    FogSkies.set(fog, sky);
    expect(FogSkies.of(fog)).toBe(sky);
    fog.colorFromSky = false;
    expect(FogSkies.of(fog)).toBeNull();
    fog.colorFromSky = true;
    FogSkies.set(fog, null);
    expect(FogSkies.of(fog)).toBeNull();
  });

  it('is saved with the scene, and on in scenes saved before it', () => {
    const fog = new SceneFog(), read = new SceneFog(), old = new SceneFog();
    fog.colorFromSky = false;
    const json = JSON.parse(JSON.stringify(fog.toJsonObject()));
    read.fromJson(json);
    expect(read.colorFromSky).toBe(false);
    delete json.colorFromSky;
    old.fromJson(json);
    expect(old.colorFromSky).toBe(true);
  });

  it('has none from a sky of plain colours', () => {
    const shader = new SkyboxShader(fakeGl().gl, new SkyboxMaterial());
    expect(shader.bindFogSky()).toBeNull();
  });
});
