/** The sky's cubemap: the views of its faces, when it is taken again, and who asks for it. */
import { vec3 } from 'gl-matrix';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, AmbientHarmonics, CubeFilter, CubeViews, DependencyManager, FrameDataBuilder, LitMaterial, LitShader, Scene, SceneEntity, REFLECTION_UNITS, Resources, SkyboxRenderer, SkyReflection, WaterBehaviour } from '../src';
import { fakeGl } from './fake-gl';

/** A context that counts draws and remembers what is bound to each unit. */
const cubeGl = () => {
  const log = { clears: 0, filters: 0, units: new Map<number, unknown>(), textures: 0 };
  let unit = 0;
  const gl: any = new Proxy({
    TEXTURE0: 1000, TEXTURE_CUBE_MAP_POSITIVE_X: 2000,
    activeTexture: (u: number) => void (unit = u - 1000),
    bindTexture: (_t: number, texture: unknown) => void log.units.set(unit, texture),
    createTexture: () => ({ id: ++log.textures }),
    createFramebuffer: () => ({}), createShader: () => ({}), createProgram: () => ({}), createVertexArray: () => ({}),
    getShaderParameter: () => true, getProgramParameter: () => true, getExtension: () => ({}), getUniformLocation: () => ({}),
    clear: () => void log.clears++,
    drawArrays: () => void log.filters++,
    isEnabled: () => false,
  } as any, { get: (t, k: string) => k in t ? t[k] : k === k.toUpperCase() ? 1 : () => undefined });
  return { gl: gl as WebGL2RenderingContext, log };
};

describe('cube views', () => {
  it('look along each axis, the way cubemaps are read', () => {
    const ahead = [0, 1, 2, 3, 4, 5].map((face) => [...vec3.transformMat3(vec3.create(), [0, 0, -1], CubeViews.toWorld(face))].map(Math.round));
    expect(ahead.map((a) => a.map((v) => v + 0))).toEqual([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]);
    // The first texel of +X is towards (1, 1, 1), as the GL specification has it.
    const first = vec3.transformMat3(vec3.create(), [-1, -1, -1], CubeViews.toWorld(0));
    expect([...first].map(Math.round)).toEqual([1, 1, 1]);
  });

  it('levels go from the sharpest to the roughest', () => {
    expect([CubeFilter.roughnessOf(0, 6), CubeFilter.roughnessOf(5, 6)]).toEqual([0, 1]);
  });
});

describe('the reflected sky', () => {
  const make = () => {
    const { gl, log } = cubeGl(), sky = new SkyReflection();
    sky.setGl(gl);
    return { sky, log };
  };

  it('is complete after the first frame, and not taken again while it stays the same', () => {
    const { sky, log } = make();
    expect(sky.update(undefined, [0.1, 0.2, 0.3, 1], 0)).toBeGreaterThan(6);
    expect(sky.texture).not.toBeNull();
    expect(log.units.get(REFLECTION_UNITS.sky)).toBe(sky.texture);
    expect([log.clears, log.filters]).toEqual([6, 36]);
    for (let t = 1; t < 50; t++) expect(sky.update(undefined, [0.1, 0.2, 0.3, 1], t * 100)).toBe(0);
  });

  it('changes a step each frame, and shows the new one only when it is complete', () => {
    const { sky } = make();
    sky.update(undefined, [0, 0, 0, 1], 0);
    const before = sky.texture;
    expect(sky.update(undefined, [1, 0, 0, 1], 100)).toBe(0); // too soon
    let frames = 0;
    while (sky.texture === before && frames < 40) {
      expect(sky.update(undefined, [1, 0, 0, 1], 300 + frames * 16)).toBe(1);
      frames++;
    }
    expect(frames).toBe(13);
  });

  it('is asked for only by water that mirrors it', () => {
    const scene = new Scene(), entity = new SceneEntity('Water'), water = new WaterBehaviour(fakeGl().gl);
    entity.addBehaviour(water);
    scene.addEntity(entity);
    const asked = () => FrameDataBuilder.build(scene, new Camera(), 0, false).reflectsSky;
    expect(asked()).toBe(true);
    water.reflectionSource = 'color';
    expect(asked()).toBe(false);
  });
});

describe('what water mirrors', () => {
  it('is saved, and is a colour in water saved before it could be the sky', () => {
    const { gl } = fakeGl(), json = JSON.parse(JSON.stringify(new WaterBehaviour(gl).toJsonObject()));
    const read = (from: object) => { const w = new WaterBehaviour(gl); w.fromJson(from as never); return w.reflectionSource; };
    expect(read(json)).toBe('scene');
    expect(read({ ...json, reflectionSource: 'sky' })).toBe('sky');
    delete json.reflectionSource;
    expect(read(json)).toBe('color');
  });
});

describe('the light of the sky', () => {
  const SIZE = 8;
  /** Faces painted by direction, as the GPU gives them. */
  const paint = (color: (d: vec3) => number[]) => [0, 1, 2, 3, 4, 5].map((face) => {
    const texels = new Float32Array(SIZE * SIZE * 4), turn = CubeViews.toWorld(face);
    for (let i = 0; i < SIZE * SIZE; i++) {
      const u = (((i % SIZE) + 0.5) / SIZE) * 2 - 1, v = ((Math.floor(i / SIZE) + 0.5) / SIZE) * 2 - 1;
      texels.set(color(vec3.normalize(vec3.create(), vec3.transformMat3(vec3.create(), [u, v, -1], turn))), i * 4);
    }
    return texels;
  });
  const close = (a: number[], b: number[], digits = 2) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], digits));

  it('is the sky\'s colour when it is the same everywhere', () => {
    const light = AmbientHarmonics.of(paint(() => [0.2, 0.5, 1]), SIZE);
    for (const n of [[0, 1, 0], [1, 0, 0], [0, -1, 0], [0.6, 0, -0.8]]) close(AmbientHarmonics.at(light, n), [0.2, 0.5, 1]);
  });

  it('comes from where the colour is', () => {
    const light = AmbientHarmonics.of(paint((d) => (d[1] > 0 ? [0, 0, 1] : [1, 0, 0])), SIZE);
    const up = AmbientHarmonics.at(light, [0, 1, 0]), down = AmbientHarmonics.at(light, [0, -1, 0]), side = AmbientHarmonics.at(light, [1, 0, 0]);
    close(up, [0, 0, 1], 1);
    close(down, [1, 0, 0], 1);
    close(side, [0.5, 0, 0.5], 1);
  });

  it('is the cosine of the angle to a small light, about', () => {
    // A light from +x of irradiance PI gives a surface facing it 1.
    const light = AmbientHarmonics.of(paint((d) => [d[0] > 0 ? 2 * d[0] : 0, 0, 0]), SIZE);
    expect(AmbientHarmonics.at(light, [1, 0, 0])[0]).toBeCloseTo(4 / 3 * 1, 1);
    expect(AmbientHarmonics.at(light, [-1, 0, 0])[0]).toBeLessThan(0.1);
  });

  it('is off in skies saved before it, and saved with them', () => {
    const { gl } = cubeGl();
    new DependencyManager().registerDependencies();
    vi.spyOn(Resources.for(gl), 'getWhiteCubemap').mockResolvedValue({ isImageLoaded: true } as never);
    // Without its pictures, which need a browser.
    class PlainSky extends SkyboxRenderer { protected override async createDefaultSkybox(): Promise<void> {} }
    const sky = new PlainSky(gl);
    expect(sky.lightsScene).toBe(false);
    sky.lightsScene = true;
    sky.lightIntensity.value = 0.5;
    const json = { ...JSON.parse(JSON.stringify(sky.toJsonObject())), shader: JSON.parse(JSON.stringify(new LitShader(gl, new LitMaterial()).toJsonObject())) }, read = new PlainSky(gl);
    read.fromJson(json);
    expect([read.lightsScene, read.lightIntensity.value]).toEqual([true, 0.5]);
    delete json.lightsScene;
    read.fromJson(json);
    expect(read.lightsScene).toBe(false);
  });

  it('a sky saved with no picture gets the white one, so that it can be photographed', async () => {
    const { gl } = cubeGl(), white = { isImageLoaded: true };
    new DependencyManager().registerDependencies();
    const asked = vi.spyOn(Resources.for(gl), 'getWhiteCubemap').mockResolvedValue(white as never);
    class PlainSky extends SkyboxRenderer { protected override async createDefaultSkybox(): Promise<void> {} }
    const sky = new PlainSky(gl);
    sky.fromJson({ shader: JSON.parse(JSON.stringify(new LitShader(gl, new LitMaterial()).toJsonObject())) });
    await vi.waitFor(() => expect(sky.material.mainTex).toBe(white));
    expect(asked).toHaveBeenCalledTimes(1);
  });
});
