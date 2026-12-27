import { expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as Record<string, unknown>).WebGL2RenderingContext ??= { SRC_ALPHA: 0x302, ONE_MINUS_SRC_ALPHA: 0x303, ONE: 1 };
});

import { MeshRendererBehaviour } from '../src/index';

it('a transparent object leaves the canvas as solid as it was', () => {
  const separate = vi.fn(), gl = new Proxy({ ONE: 1, ONE_MINUS_SRC_ALPHA: 0x303, SRC_ALPHA: 0x302, blendFuncSeparate: separate } as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : () => null),
  }) as unknown as WebGL2RenderingContext;
  const renderer = new MeshRendererBehaviour(gl);
  renderer.enableBlend = true;
  (renderer as unknown as { setGlSettings(): void }).setGlSettings();
  const [source, target, alphaSource, alphaTarget] = separate.mock.calls[0];
  expect([source, target]).toEqual([renderer.blendMode.sourcefactor, renderer.blendMode.destfactor]);
  // A solid canvas (1) with an object of any opacity on it.
  const factor = (f: number, a: number) => (f === 1 ? 1 : 1 - a);
  for (const a of [0, 0.3, 1]) expect(a * factor(alphaSource, a) + factor(alphaTarget, a)).toBe(1);
});
