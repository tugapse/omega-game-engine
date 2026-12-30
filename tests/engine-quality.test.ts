import { afterEach, describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  EngineQuality, QUALITY_PRESETS, RenderPipeline, RenderPipelineSettings, RenderQuality, ShadowFilter, ShadowMapSize,
} from '../src/core/render';

describe('EngineQuality', () => {
  afterEach(() => {
    EngineQuality.resetHost();
    EngineQuality.current = null;
  });

  it('multiplies the scene numbers and replaces its choices', () => {
    expect(EngineQuality.scale(60, 'shadowDistance')).toBe(60);
    expect(EngineQuality.pick(ShadowMapSize.Large, 'shadowMapSize')).toBe(ShadowMapSize.Large);
    EngineQuality.host = { shadowDistance: 0.5, shadowMapSize: ShadowMapSize.Small, shadows: false };
    expect(EngineQuality.scale(60, 'shadowDistance')).toBe(30);
    expect(EngineQuality.pick(ShadowMapSize.Large, 'shadowMapSize')).toBe(ShadowMapSize.Small);
    expect(EngineQuality.pick(true, 'shadows')).toBe(false);
  });

  it('combines the host with the render pipeline', () => {
    const p = new RenderPipeline();
    p.settings.renderScale.value = 0.8;
    p.settings.dynamicResolution = true;
    (p as any)._dynamicFactor = 0.5;
    expect(p.currentRenderScale).toBeCloseTo(0.4);
    EngineQuality.host.renderScale = 0.5;
    EngineQuality.host.dynamicResolution = false;
    expect(p.currentRenderScale).toBeCloseTo(0.4);
    // The deprecated aliases read and write the same layer.
    expect(RenderPipeline.hostScale).toBe(0.5);
    expect(RenderPipeline.hostDynamicResolution).toBe(false);
    RenderPipeline.hostScale = 1;
    RenderPipeline.hostDynamicResolution = null;
    expect(EngineQuality.host).toEqual({ renderScale: undefined, dynamicResolution: undefined });
  });

  it('takes the detail distance from the scene drawn, the host first', () => {
    expect(EngineQuality.terrainDetailDistance).toBe(150);
    const s = new RenderPipelineSettings();
    s.terrainDetailDistance.value = 80;
    EngineQuality.current = s;
    expect(EngineQuality.terrainDetailDistance).toBe(80);
    EngineQuality.host.terrainDetailDistance = 300;
    expect(EngineQuality.terrainDetailDistance).toBe(300);
  });

  it('is never saved with a scene', () => {
    const p = new RenderPipeline();
    const before = JSON.stringify(p.toJsonObject());
    EngineQuality.host = {
      renderScale: 0.5, dynamicResolution: true, shadows: false, shadowDistance: 2, shadowMapSize: ShadowMapSize.Small,
      shadowFilter: ShadowFilter.Soft, maxSpotShadows: 0, maxPointShadows: 0, terrainDetailDistance: 40,
      terrainLodBias: 0.5, triplanar: false, parallax: false, grassRadius: 0.5, grassDensity: 0.5, treeDensity: 0.5, treeShadows: false,
    };
    expect(JSON.stringify(p.toJsonObject())).toBe(before);
  });
});

describe('quality presets', () => {
  const pipelineKeys = [
    'renderScale', 'dynamicResolution', 'shadowsEnabled', 'shadowDistance', 'shadowMapSize', 'shadowFilter',
    'maxSpotShadows', 'maxPointShadows', 'terrainDetailDistance', 'reflections', 'clouds', 'postEffects',
  ];

  it('has Low to Ultra, every field in each', () => {
    const qualities = [RenderQuality.Low, RenderQuality.Medium, RenderQuality.High, RenderQuality.Ultra];
    for (const q of qualities) {
      const preset = QUALITY_PRESETS[q];
      expect(Object.keys(preset.pipeline).sort()).toEqual([...pipelineKeys].sort());
      expect(Object.keys(preset.terrain).sort()).toEqual(['grassDensity', 'grassRadius', 'lodBias', 'parallax', 'treeShadows', 'triplanar']);
    }
  });

  it('applyQuality sets every pipeline field and returns the terrain part', () => {
    for (const q of [RenderQuality.Low, RenderQuality.Ultra, RenderQuality.Medium, RenderQuality.High]) {
      const s = new RenderPipelineSettings();
      const terrain = s.applyQuality(q);
      expect(s.pipelineQuality()).toEqual(QUALITY_PRESETS[q].pipeline);
      expect(terrain).toEqual(QUALITY_PRESETS[q].terrain);
      // A copy: changing it leaves the table alone.
      terrain.lodBias = 99;
      expect(QUALITY_PRESETS[q].terrain.lodBias).not.toBe(99);
    }
  });

  it('High is the defaults', () => {
    expect(new RenderPipelineSettings().pipelineQuality()).toEqual(QUALITY_PRESETS[RenderQuality.High].pipeline);
  });
});

describe('terrainDetailDistance setting', () => {
  it('is saved, and old scenes without it load with 150', () => {
    const s = new RenderPipelineSettings();
    s.terrainDetailDistance.value = 250;
    const json = s.toJsonObject();
    const back = new RenderPipelineSettings();
    back.fromJson(json);
    expect(back.terrainDetailDistance.value).toBe(250);

    const old = { ...json } as any;
    delete old.terrainDetailDistance;
    const loaded = new RenderPipelineSettings();
    loaded.fromJson(old);
    expect(loaded.terrainDetailDistance.value).toBe(150);
  });
});

describe('Scene.applyQuality', () => {
  afterEach(() => EngineQuality.resetHost());

  it('sets the pipeline and every terrain, grass and trees behaviour', async () => {
    const { Scene, SceneEntity, TerrainBehaviour, TerrainGrassBehaviour, TerrainVegetationBehaviour } = await import('../src');
    const gl = {} as WebGL2RenderingContext;
    const scene = new Scene();
    const e = new SceneEntity('Terrain');
    const terrain = new TerrainBehaviour(gl), grass = new TerrainGrassBehaviour(gl), trees = new TerrainVegetationBehaviour(gl);
    e.behaviours.push(terrain, grass, trees);
    scene.objects.push(e);

    const t = scene.applyQuality(RenderQuality.Low);
    const low = QUALITY_PRESETS[RenderQuality.Low];
    expect(t).toEqual(low.terrain);
    expect(scene.renderPipeline.settings.pipelineQuality()).toEqual(low.pipeline);
    expect([terrain.lodBias, terrain.material.triplanar, terrain.material.parallax]).toEqual([low.terrain.lodBias, low.terrain.triplanar, false]);
    expect([grass.radius, grass.density]).toEqual([low.terrain.grassRadius, low.terrain.grassDensity]);
    expect(trees.castShadows).toBe(false);

    scene.applyQuality(RenderQuality.Ultra);
    expect(grass.radius).toBe(QUALITY_PRESETS[RenderQuality.Ultra].terrain.grassRadius);
    expect(trees.castShadows).toBe(true);
  }, 30_000); // Slow when the whole suite runs in parallel.

  it('the host multipliers never reach what the behaviours save', async () => {
    const { TerrainGrassBehaviour, TerrainVegetationBehaviour } = await import('../src');
    const grass = new TerrainGrassBehaviour({} as WebGL2RenderingContext);
    const trees = new TerrainVegetationBehaviour({} as WebGL2RenderingContext);
    const before = JSON.stringify([grass.toJsonObject(), trees.toJsonObject()]);
    EngineQuality.host = { grassRadius: 0.5, grassDensity: 0.5, treeDensity: 0.5, treeShadows: false };
    grass.refresh();
    trees.refresh();
    expect(JSON.stringify([grass.toJsonObject(), trees.toJsonObject()])).toBe(before);
  });

  it('a scene saved when four were the limit can ask for more', () => {
    const settings = new RenderPipelineSettings(), saved = settings.toJsonObject();
    saved['maxSpotShadows'].max = 4;
    settings.fromJson(saved);
    expect(settings.maxSpotShadows.value).toBe(4);
    settings.maxSpotShadows.value = 10;
    expect(settings.maxSpotShadows.value).toBe(10);
  });
});
