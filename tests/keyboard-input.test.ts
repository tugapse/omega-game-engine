import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Keybord, InputFrame } from '../src/core/input';
import { InputManager } from '../src/managers/input-manager';

/** A canvas that keeps its listeners, so the test can send key events. */
function fakeCanvas() {
  const listeners = new Map<string, (event: any) => void>();
  const canvas = { addEventListener: (type: string, fn: (event: any) => void) => listeners.set(type, fn), removeEventListener: () => undefined };
  const send = (type: 'keydown' | 'keyup', key: string) => listeners.get(type)!({ key, preventDefault: () => undefined });
  return { canvas: canvas as unknown as HTMLCanvasElement, send };
}

describe('Keybord', () => {
  it('tells a held key from one pressed or released in this frame', () => {
    const { canvas, send } = fakeCanvas();
    const g = globalThis as any;
    g.document ??= { addEventListener: () => undefined };
    g.window ??= { addEventListener: () => undefined };
    new InputManager({} as any, canvas).initialize();

    send('keydown', 'W');
    expect(Keybord.isKeyDown('w')).toBe(true);
    expect(Keybord.isKeyPressed('w')).toBe(true);

    InputFrame.clear();
    send('keydown', 'w'); // auto-repeat while held
    expect(Keybord.isKeyDown('w')).toBe(true);
    expect(Keybord.isKeyPressed('w')).toBe(false);

    send('keyup', 'w');
    expect(Keybord.isKeyDown('w')).toBe(false);
    expect(Keybord.isKeyReleased('w')).toBe(true);

    InputFrame.clear();
    expect(Keybord.isKeyReleased('w')).toBe(false);
  });
});
