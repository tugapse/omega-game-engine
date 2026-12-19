/** The clouds that have a volume: when their pictures are drawn, and which ones show. */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { CloudDome, SkyMotion, CloudQuality, CloudVolume, EngineQuality, SkyboxMaterial, SkyboxShader } from '../src';
import { fakeGl } from './fake-gl';

const VOLUME: CloudVolume = { shape: [0.07, 0.5, 1, 0.4], move: [0, 0, 0, 0], height: 1.6, size: 1, sun: [0, 1, 0] };

/** Pictures that only write down the rows drawn. */
function dome() {
  const made = new CloudDome({} as WebGL2RenderingContext), rows: number[] = [];
  let frame = 0;
  (made as any).create = (size: number) => { (made as any).size = size; };
  (made as any).draw = (_: CloudVolume, _from: number, count: number) => rows.push(count);
  /** Frames until it starts another picture. */
  const turn = (volume = VOLUME): number => {
    const layer = (made as any).drawing;
    for (let count = 1; count < 200; count++) {
      made.step(volume, 1024, ++frame);
      if ((made as any).drawing !== layer) return count;
    }
    return Infinity;
  };
  return { made, rows, turn };
}

describe('the pictures of the clouds', () => {
  it('are drawn whole, a strip a frame and once a frame', () => {
    const { made, rows, turn } = dome();
    made.step(VOLUME, 1024, 0);
    made.step(VOLUME, 1024, 0);
    expect(rows.length).toBe(1);
    turn();
    expect(rows.reduce((a, b) => a + b)).toBe(1024);
    expect(made.ready).toBe(true);
    expect(turn()).toBeGreaterThanOrEqual(32);
  });

  it('are the last two, never the one being drawn', () => {
    const { made, turn } = dome();
    expect(made.ready).toBe(false);
    for (let i = 0; i < 7; i++) {
      turn();
      expect(made.view([0, 0]).shown.slice(0, 2)).not.toContain((made as any).drawing);
    }
  });

  it('go with the wind and the camera', () => {
    const { made, turn } = dome();
    turn();
    turn();
    expect(made.view([0.2, -0.1]).moved).toEqual([0.2, -0.1, 0.2, -0.1]);
  });

  it('hurry when the sky is another, and not for a little wind', () => {
    const { turn } = dome();
    turn();
    turn();
    expect(turn({ ...VOLUME, move: [0.1, 0, 0, 0] })).toBeGreaterThan(20);
    expect(turn({ ...VOLUME, shape: [0.07, 0.9, 1, 0.4] })).toBeLessThanOrEqual(9);
    expect(CloudDome.changed(VOLUME, { ...VOLUME, sun: [0.1, 0.99, 0] })).toBe(true);
    expect(CloudDome.changed(VOLUME, { ...VOLUME, move: [3, 0, 0, 0] })).toBe(true);
  });
});

describe('the size of the clouds', () => {
  it('is 1 by default, and goes down with their detail to a limit', () => {
    expect(SkyMotion.cloudSize(0.05)).toBe(1);
    expect(SkyMotion.cloudSize(0.2)).toBeCloseTo(0.25, 5);
    expect(SkyMotion.cloudSize(2)).toBe(0.15);
  });
});

describe('a sky with clouds that have a volume', () => {
  afterEach(() => EngineQuality.resetHost());

  it('has them with an atmosphere, where the quality allows it, and once they are drawn', () => {
    const material = new SkyboxMaterial(), shader = new SkyboxShader(fakeGl().gl, material), has = () => (shader as any).hasVolume;
    EngineQuality.host.clouds = CloudQuality.Volume;
    shader.clouds.useClouds = shader.clouds.volumetric = true;
    expect(has()).toBe(false);
    material.atmosphere = true;
    expect(has()).toBe(true);
    expect((shader as any).showsVolume).toBe(false);
    EngineQuality.host.clouds = CloudQuality.Flat;
    expect(has()).toBe(false);
  });
});
