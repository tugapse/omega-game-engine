/** The water: its waves, its sheet, what is saved, and the copy of the scene it reads. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, FrameDataBuilder, GeometryPass, Scene, SceneEntity, WaterBehaviour, WaterMesh, WaterWaves } from '../src';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { fakeGl } from './fake-gl';

const WAVES_GLSL = EMBEDDED_SHADERS['assets/shaders/water/waves.glsl'];

const water = () => {
  const { gl } = fakeGl(), scene = new Scene(), entity = new SceneEntity('Water'), behaviour = new WaterBehaviour(gl);
  entity.addBehaviour(behaviour);
  entity.transform.setLocalPosition(10, 5, -20);
  entity.transform.setLocalScale(40, 1, 20);
  scene.addEntity(entity);
  entity.transform.updateMatrices();
  return { scene, entity, behaviour, gl };
};

describe('water waves', () => {
  it('stay within the wave height and move', () => {
    const waves = new WaterWaves(), settings = { waveHeight: 0.5, waveLength: 9, waveDirection: 30, waveSpeed: 1, choppiness: 0.7 };
    waves.set(settings, 1);
    const before = Array.from({ length: 400 }, (_, i) => waves.heightAt(i * 0.37, i * 0.21));
    expect(Math.max(...before.map(Math.abs))).toBeLessThanOrEqual(0.5);
    expect(Math.max(...before)).toBeGreaterThan(0.2);
    waves.set(settings, 1.5);
    expect(waves.heightAt(0, 0)).not.toBeCloseTo(before[0], 3);
  });

  it('are left out when the mesh is too coarse to show them', () => {
    const waves = new WaterWaves();
    waves.set({ waveHeight: 1, waveLength: 2, waveDirection: 0, waveSpeed: 1, choppiness: 0 }, 0.3);
    expect(Math.abs(waves.heightAt(0.4, 0.2, 50))).toBe(0);
  });

  it('use the numbers the shader has', () => {
    expect(WAVES_GLSL).toContain('smoothstep(0.2, 0.4, cell');
    expect(WAVES_GLSL).toContain('#define WAVES 4');
  });
});

describe('water behaviour', () => {
  it('tells its height inside the sheet and nothing outside', () => {
    const { behaviour } = water();
    behaviour.waveHeight = 0.25;
    const height = behaviour.heightAt(25, -14)!;
    expect(Math.abs(height - 5)).toBeLessThanOrEqual(0.25);
    expect(behaviour.heightAt(31, -20)).toBeUndefined();
    expect(behaviour.heightAt(10, -31)).toBeUndefined();
  });

  it('follows the sheet when it is turned', () => {
    const { behaviour, entity } = water();
    entity.transform.setLocalRotation(0, 90, 0);
    expect(behaviour.heightAt(10, -35)).toBeDefined();
    expect(behaviour.heightAt(25, -20)).toBeUndefined();
  });

  it('is saved and read back without its mesh', () => {
    const { behaviour, gl } = water();
    behaviour.waveHeight = 1.5;
    behaviour.deepColor.set(0.1, 0.2, 0.3, 1);
    behaviour.playInEditor = false;
    const json = JSON.parse(JSON.stringify(behaviour.toJsonObject()));
    expect(json.mesh).toBeUndefined();
    expect(json.shader).toBeUndefined();
    const read = new WaterBehaviour(gl);
    read.fromJson(json);
    expect(read.className).toBe('WaterBehaviour');
    expect([read.waveHeight, read.playInEditor, read.foam]).toEqual([1.5, false, behaviour.foam]);
    expect(read.deepColor.b).toBeCloseTo(0.3);
    expect(read.active).toBe(true);
  });

  it('divides the sheet as its waves need, up to a limit', () => {
    expect(WaterMesh.divisionsFor(10, 5)).toBe(16);
    expect(WaterMesh.divisionsFor(50, 5)).toBe(64);
    expect(WaterMesh.divisionsFor(5000, 1)).toBe(254);
    const finest = WaterMesh.of(254);
    expect(finest.vertices.length).toBeLessThanOrEqual(65536);
    expect(finest.indexCount).toBe(254 * 254 * 6);
  });
});

describe('the copy of the scene', () => {
  const draw = (scene: Scene) => {
    const camera = new Camera(), order: string[] = [];
    camera.initialize();
    const frame = FrameDataBuilder.build(scene, camera, 0, false);
    for (const e of [...frame.opaque, ...frame.transparent]) e.draw = () => void order.push(e.name);
    const { gl } = fakeGl();
    Object.assign(gl, { bindBufferBase: () => {} });
    const pass = new GeometryPass(gl);
    (pass as unknown as { ubo: object }).ubo = { update: () => {} };
    pass.execute(scene, { gl: null as never, frame, target: null as never, sceneCopy: { capture: () => order.push('copy') } as never });
    return order;
  };

  it('is made once, before the first water', () => {
    const { scene } = water();
    const second = new SceneEntity('Water 2');
    second.addBehaviour(new WaterBehaviour(fakeGl().gl));
    scene.addEntity(second);
    const order = draw(scene);
    expect(order[0]).toBe('copy');
    expect(order.filter((o) => o === 'copy')).toHaveLength(1);
    expect(order).toHaveLength(3);
  });

  it('is not made without water', () => {
    expect(draw(new Scene())).toEqual([]);
  });
});

describe('transparent things around water', () => {
  it('are drawn before it when it is between them and the camera, else after it', () => {
    const { scene, entity, gl } = water();
    const add = (name: string, y: number) => {
      const e = new SceneEntity(name), r = new WaterBehaviour(gl);
      // Any transparent renderer without a level of its own.
      Object.defineProperty(r, 'levelHeight', { value: null });
      e.addBehaviour(r);
      e.transform.setLocalPosition(12, y, -20);
      scene.addEntity(e);
      e.transform.updateMatrices();
    };
    add('above', 7);
    add('below', 3);
    const order = (height: number) => {
      const camera = new Camera();
      camera.transform.setLocalPosition(0, height, 10);
      camera.transform.updateMatrices();
      return FrameDataBuilder.build(scene, camera, 0, false).transparent.map((e) => e.name);
    };
    expect(entity.name).toBe('Water');
    expect(order(8)).toEqual(['below', 'Water', 'above']);
    expect(order(0)).toEqual(['above', 'Water', 'below']);
  });
});
