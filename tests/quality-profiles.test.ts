/** A game's own quality levels. */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { EngineQuality, QualityProfiles, RenderPipelineSettings, RenderQuality } from '../src';

const SET = {
  profiles: [{ name: 'Low', overrides: { renderScale: 0.5, shadows: false } }, { name: 'High', overrides: {} }],
  desktop: 'High', mobile: 'Low',
};

describe('QualityProfiles', () => {
  afterEach(() => { QualityProfiles.load(null); EngineQuality.resetHost(); vi.restoreAllMocks(); });

  it('uses a profile in place of the one before', () => {
    QualityProfiles.load(SET);
    expect([QualityProfiles.names, QualityProfiles.current]).toEqual([['Low', 'High'], null]);
    expect(QualityProfiles.use('Low')).toBe(true);
    expect([EngineQuality.scale(1, 'renderScale'), EngineQuality.pick(true, 'shadows')]).toEqual([0.5, false]);
    expect(QualityProfiles.use('Nope')).toBe(false);
    expect([QualityProfiles.current, EngineQuality.host.renderScale]).toEqual(['Low', 0.5]);
    QualityProfiles.use('High');
    expect(EngineQuality.host).toEqual({});
    QualityProfiles.use(null);
    expect(QualityProfiles.current).toBeNull();
  });

  it('leaves the loaded profiles alone when a script changes the overrides in use', () => {
    QualityProfiles.load(SET);
    QualityProfiles.use('Low');
    EngineQuality.host.renderScale = 2;
    QualityProfiles.use('Low');
    expect(EngineQuality.host.renderScale).toBe(0.5);
  });

  it('suggests by device', () => {
    QualityProfiles.load(SET);
    const device = vi.spyOn(RenderPipelineSettings, 'suggestedQuality').mockReturnValue(RenderQuality.Low);
    expect(QualityProfiles.suggested()).toBe('Low');
    device.mockReturnValue(RenderQuality.High);
    expect(QualityProfiles.suggested()).toBe('High');
  });

  it('keeps what is right and leaves the rest out', () => {
    expect(QualityProfiles.read('x')).toEqual({ profiles: [], desktop: null, mobile: null });
    const set = QualityProfiles.read({
      profiles: [
        { name: ' A ', overrides: { renderScale: 99, shadows: 1, shadowMapSize: 3, shadowFilter: 4, triplanar: false, other: 1, grassDensity: NaN } },
        { name: 'A' }, { name: '' }, null, { name: 'B' },
      ],
      desktop: 'A', mobile: 'gone',
    });
    expect(set).toEqual({ profiles: [{ name: 'A', overrides: { renderScale: 4, shadowFilter: 4, triplanar: false } }, { name: 'B', overrides: {} }], desktop: 'A', mobile: null });
  });
});
