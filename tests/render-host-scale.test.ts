import { afterEach, describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, Engine, Scene } from '../src';
import { RenderPipeline } from '../src/core/render/render-pipeline';

describe('RenderPipeline host scale', () => {
  afterEach(() => {
    RenderPipeline.hostScale = 1;
    RenderPipeline.hostDynamicResolution = null;
  });

  it('multiplies the scene render scale and is not saved', () => {
    const p = new RenderPipeline();
    p.settings.renderScale.value = 0.8;
    RenderPipeline.hostScale = 0.5;
    expect(p.currentRenderScale).toBeCloseTo(0.4);
    expect(JSON.stringify(p.toJsonObject())).not.toContain('hostScale');
  });

  it('can turn dynamic resolution off whatever the scene says', () => {
    const p = new RenderPipeline();
    p.settings.dynamicResolution = true;
    (p as any)._dynamicFactor = 0.5;
    expect(p.currentRenderScale).toBeCloseTo(0.5);
    RenderPipeline.hostDynamicResolution = false;
    expect(p.currentRenderScale).toBeCloseTo(1);
  });
});

describe('the background a host gives', () => {
  /** What the pipeline takes as its colour, and what it asked the GPU for. */
  function rendered(background?: [number, number, number, number]) {
    const asked: number[] = [], gl = { COLOR_CLEAR_VALUE: 7, getParameter: (what: number) => { asked.push(what); return [0.5, 0.5, 0.5, 1]; } };
    const engine = Object.assign(Object.create(Engine.prototype), { scene: new Scene() }) as Engine, pipeline = (engine as any).scene.renderPipeline as RenderPipeline;
    Camera.setMainCamera(new Camera());
    const seen: number[][] = [];
    Object.assign(pipeline, { scene: (engine as any).scene, _gl: gl, _copy: {}, renderView: (...a: unknown[]) => seen.push(Array.from(a[4] as Float32Array)),
      _shadowmapPass: { resetStats: () => {} }, applySettings: () => {}, textureCameras: () => [], updateProbes: () => {}, ui: { render: () => {} } });
    (engine as any).scene.gl = gl;
    engine.render(background);
    return { seen, asked, json: JSON.stringify(pipeline.toJsonObject()) };
  }

  it('is used without asking the GPU, and is not saved', () => {
    const { seen, asked, json } = rendered([0.25, 0.5, 0.75, 1]);
    expect(seen).toEqual([[0.25, 0.5, 0.75, 1]]);
    expect(asked).not.toContain(7);
    expect(json).not.toContain('"background"');
  });

  it('is that of gl.clearColor when it gives none', () => {
    const { seen, asked } = rendered();
    expect(seen).toEqual([[0.5, 0.5, 0.5, 1]]);
    expect(asked).toContain(7);
  });
});
