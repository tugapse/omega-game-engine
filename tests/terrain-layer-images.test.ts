/** Terrain layers with their own images: loaded through the context's resource loader. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Resources } from '../src/core/resources/resources';
import { TerrainMaterial } from '../src/terrain/terrain-material';
import { TextureArray } from '../src/textures/texture-array';
import { TerrainLayers } from '../src/terrain/terrain-rules';

const gl = new Proxy({}, {
  get: (_, key) => (key === 'createTexture' ? () => ({}) : key === 'getExtension' ? () => null : typeof key === 'string' && /^[A-Z]/.test(key) ? 0 : () => undefined),
}) as WebGL2RenderingContext;

const image = () => ({ width: 2, height: 2, close: vi.fn() });
const tick = () => new Promise((r) => setTimeout(r));

function material(): TerrainMaterial {
  const m = new TerrainMaterial();
  m.textureSize = 4;
  m.layers = [TerrainLayers.make('mine', 'grass', { albedoUri: 'asset://1' })];
  return m;
}

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: () => ({ getContext: () => ({ drawImage: vi.fn(), getImageData: () => ({ data: new Uint8ClampedArray(4 * 4 * 4).fill(7) }) }) }),
  });
});
afterEach(() => {
  Resources.setLoader(null);
  Resources.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('terrain layer images', () => {
  it('load asset:// through the host loader', async () => {
    const img = image();
    const loadImage = vi.fn(async () => img as any);
    Resources.setLoader({ loadText: vi.fn(), loadImage });
    const set = vi.spyOn(TextureArray.prototype, 'setLayer');
    material().textures(gl);
    const generated = set.mock.calls.length;
    await tick();
    expect(loadImage).toHaveBeenCalledWith('asset://1');
    expect(set.mock.calls.length).toBe(generated + 1);
    expect(img.close).toHaveBeenCalled();
  });

  it('are dropped when the arrays were made again meanwhile', async () => {
    const waiting: ((i: any) => void)[] = [];
    Resources.setLoader({ loadText: vi.fn(), loadImage: () => new Promise((r) => waiting.push(r)) });
    const m = material();
    const old = m.textures(gl).albedo;
    old.destroy();
    const set = vi.spyOn(old, 'setLayer');
    waiting[0](image());
    await tick();
    expect(set).not.toHaveBeenCalled();
  });
});
