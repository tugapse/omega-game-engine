/** The water under a surface of one's own (a shader graph's): the view under it, floating, its level for graphs. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, Scene, SceneEntity, ShaderGlobals, UnderwaterEffect, WaterVolumeBehaviour } from '../src';

const pool = () => {
  const scene = new Scene(), entity = new SceneEntity('Pool'), volume = new WaterVolumeBehaviour();
  entity.addBehaviour(volume);
  entity.transform.setLocalPosition(0, 1, 0);
  entity.transform.setLocalScale(6, 1, 4);
  scene.addEntity(entity);
  entity.transform.updateMatrices();
  const effect = new UnderwaterEffect();
  const found = (x: number, y: number, z = 0) => {
    const camera = new Camera();
    camera.transform.setLocalPosition(x, y, z);
    camera.transform.updateMatrices();
    return effect.find(scene, camera);
  };
  return { volume, found };
};

describe('a water volume', () => {
  it('brings the view under water only inside it', () => {
    const { found, volume } = pool();
    expect(found(0, 0.5)).toBe(true);
    expect(found(0, 3)).toBe(false);
    expect(found(5, 0.5)).toBe(false);
    volume.underwater = 0;
    expect(found(0, 0.5)).toBe(false);
  });

  it('is flat unless given waves, and follows them when it is', () => {
    const { volume } = pool();
    expect(volume.heightAt(1, 1)).toBe(1);
    expect(volume.heightAt(4, 0)).toBeUndefined();
    volume.waveHeight = 0.3;
    volume.update(2);
    const height = volume.heightAt(1, 1)!;
    expect(height).not.toBe(1);
    expect(volume.isUnder([1, height - 0.01, 1])).toBe(true);
    expect(volume.isUnder([1, height + 0.01, 1])).toBe(false);
  });

  it('gives its level to graphs under the name chosen, and forgets the old one', () => {
    const { volume } = pool();
    volume.update(0.1);
    expect(ShaderGlobals.get('pool_level')).toBeUndefined();
    volume.levelGlobal = 'pool_level';
    volume.update(0.1);
    expect(ShaderGlobals.get('pool_level')).toEqual([1]);
    volume.levelGlobal = 'level';
    volume.update(0.1);
    expect(ShaderGlobals.get('pool_level')).toBeUndefined();
    expect(ShaderGlobals.get('level')).toEqual([1]);
    volume.destroy();
    expect(ShaderGlobals.get('level')).toBeUndefined();
  });

  it('is saved', () => {
    const { volume } = pool();
    volume.levelGlobal = 'pool_level';
    volume.deepColor.set(0.5, 0.25, 0.75, 1);
    const read = new WaterVolumeBehaviour();
    read.fromJson(JSON.parse(JSON.stringify(volume.toJsonObject())));
    expect(read.levelGlobal).toBe('pool_level');
    expect([read.deepColor.r, read.deepColor.g, read.deepColor.b]).toEqual([0.5, 0.25, 0.75]);
    expect(read.toJsonObject()['waves']).toBeUndefined();
  });
});
