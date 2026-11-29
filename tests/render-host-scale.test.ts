import { afterEach, describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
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
