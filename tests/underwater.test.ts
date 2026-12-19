/** Under water: when the effect is drawn, and the light it takes. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, Color, DirectionalLight, Light, Scene, SceneEntity, UnderwaterEffect, WaterBehaviour } from '../src';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { withIncludes } from '../src/shaders/shader-includes';
import { fakeGl } from './fake-gl';

const lake = () => {
  const scene = new Scene(), entity = new SceneEntity('Water'), water = new WaterBehaviour(fakeGl().gl);
  entity.addBehaviour(water);
  entity.transform.setLocalPosition(0, 5, 0);
  entity.transform.setLocalScale(40, 1, 40);
  scene.addEntity(entity);
  entity.transform.updateMatrices();
  const effect = new UnderwaterEffect();
  const found = (x: number, y: number, z = 0) => {
    const camera = new Camera();
    camera.transform.setLocalPosition(x, y, z);
    camera.transform.updateMatrices();
    return effect.find(scene, camera);
  };
  return { water, entity, found };
};

describe('under water', () => {
  it('is drawn only with the camera in the water', () => {
    const { found } = lake();
    expect(found(0, 2)).toBe(true);
    expect(found(0, 8)).toBe(false);
    expect(found(25, 2)).toBe(false);
  });

  it('is not drawn when turned off or hidden', () => {
    const { water, entity, found } = lake();
    water.underwater = 0;
    expect(found(0, 2)).toBe(false);
    water.underwater = 1;
    entity.show = false;
    expect(found(0, 2)).toBe(false);
  });

  it('follows the waves at the surface', () => {
    const { water } = lake();
    const height = water.heightAt(3, 4)!;
    expect(water.isUnder([3, height - 0.01, 4])).toBe(true);
    expect(water.isUnder([3, height + 0.01, 4])).toBe(false);
  });

  it('is saved, and waters saved before have it', () => {
    const { water } = lake(), json = JSON.parse(JSON.stringify(water.toJsonObject()));
    json.underwaterSight = 12;
    delete json.sunRays;
    const read = new WaterBehaviour(fakeGl().gl);
    read.fromJson(json);
    expect([read.underwater, read.underwaterSight, read.sunRays]).toEqual([1, 12, 0.5]);
  });

  it('takes the light of the sun while it is up', () => {
    const sun = new DirectionalLight('Sun'), ambient = new Light('Ambient');
    ambient.color = new Color(0.2, 0.4, 0.6, 0.5);
    sun.color = new Color(1, 1, 1, 1);
    const from = (direction: number[]) => {
      Object.defineProperty(sun, 'direction', { value: direction, configurable: true });
      return UnderwaterEffect.light([ambient, sun]);
    };
    expect(from([0, -1, 0]).sun).toEqual([1, 1, 1]);
    expect(from([0, 1, 0]).sun).toEqual([0, 0, 0]);
    expect(from([0, 1, 0]).sky[2]).toBeCloseTo(0.6);
  });

  it('has all the functions its shader asks for', () => {
    expect(withIncludes(EMBEDDED_SHADERS['assets/shaders/water/underwater.frag'])).not.toContain('@INCLUDE');
    expect(withIncludes(EMBEDDED_SHADERS['assets/shaders/water/water.frag'])).not.toContain('@INCLUDE');
  });
});
