/** What the renderers remember of the GL state, and the order they draw in. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, FrameDataBuilder, LitMaterial, LitShader, ProgramState, RendererBehaviour, RenderLayer, Scene, SceneEntity, Sphere } from '../src';
import { SceneFog } from '../src/core/scene-fog';
import { SceneUniforms } from '../src/core/render/scene-uniforms';
import { VertexArray } from '../src/core/render/vertex-array';
import { giveProgram } from './give-program';

describe('ProgramState', () => {
  it('asks the driver for each location once, also for the missing ones', () => {
    const gl = { getUniformLocation: vi.fn((_p, n) => (n === 'u_a' ? {} : null)), getAttribLocation: vi.fn(() => 3) };
    const program = {};
    const state = ProgramState.of(gl as any, program);
    expect(ProgramState.of(gl as any, program)).toBe(state);
    expect(state.uniform('u_a')).toBe(state.uniform('u_a'));
    expect([state.uniform('u_b'), state.uniform('u_b')]).toEqual([null, null]);
    expect(state.attribute('a_p') + state.attribute('a_p')).toBe(6);
    expect(gl.getUniformLocation).toHaveBeenCalledTimes(2);
    expect(gl.getAttribLocation).toHaveBeenCalledTimes(1);
  });

  it('knows a value the program already has, at the precision it is sent', () => {
    const state = ProgramState.of({} as any, {});
    expect([state.changes('f', 0.1), state.changes('f', 0.1), state.changes('f', 0.2)]).toEqual([true, false, true]);
    const v = [0.1, 0.2, 0.3];
    expect([state.changes('v', v), state.changes('v', v)]).toEqual([true, false]);
    v[2] = 0.4; // the same array, changed in place
    expect([state.changes('v', v), state.changes('v', new Float32Array(v))]).toEqual([true, false]);
  });
});

describe('the scene\'s uniforms', () => {
  const fogOf = (density: number) => Object.assign(new SceneFog(), { enabled: true, density });
  const setUp = async () => {
    const sent: [string, unknown][] = [];
    const note = (at: { name: string }, value: unknown) => sent.push([at.name, value]);
    const gl = new Proxy({
      getUniformLocation: (_p: object, name: string) => ({ name }), uniform1f: note, uniform1i: note,
    } as Record<string, unknown>, { get: (t, k: string) => (k in t ? t[k] : /^[A-Z_0-9]+$/.test(k) ? 1 : () => null) }) as unknown as WebGL2RenderingContext;
    Camera.setMainCamera(new Camera());
    const program = {}, shaders = [0, 1].map(() => { const s = new LitShader(gl, new LitMaterial()); giveProgram(s, undefined, program); return s; });
    const fog = fogOf(0.5), draw = (shader: LitShader, of = fog) => {
      sent.length = 0;
      shader.use();
      SceneUniforms.send(gl, shader, { fog: of, receiveShadows: true, readsScene: false, reflectionPoint: () => [0, 0, 0] });
      return sent.filter(([name]) => /fog/i.test(name)).map(([name]) => name);
    };
    return { shaders, fog, draw, last: (name: string) => sent.filter((s) => s[0] === name).at(-1)?.[1] };
  };

  it('reach a program once in a view, for all the shaders that share it, and again in the next', async () => {
    const { shaders: [a, b], fog, draw, last } = await setUp();
    SceneUniforms.during(() => {
      expect(draw(a)).toContain('u_FogDensity');
      fog.density = 0.7; // too late for this view
      expect([draw(b), draw(a)]).toEqual([[], []]);
    });
    SceneUniforms.during(() => {
      expect(draw(b)).toEqual(['u_FogDensity']);
      expect(last('u_FogDensity')).toBe(0.7);
    });
  });

  it('are sent at once when the scene is another one, and outside of any view', async () => {
    const { shaders: [a], fog, draw, last } = await setUp();
    SceneUniforms.during(() => {
      draw(a);
      draw(a, fogOf(0.2));
      expect(last('u_FogDensity')).toBe(0.2);
    });
    draw(a);
    fog.density = 0.9;
    draw(a);
    expect(last('u_FogDensity')).toBe(0.9);
  });

  it('come back after something drawn without fog turned it off for itself', async () => {
    const { shaders: [a, b], draw, last } = await setUp();
    SceneUniforms.during(() => {
      draw(a);
      a.setInt('u_fogEnabled', 0);
      draw(b);
      expect(last('u_fogEnabled')).toBe(1);
    });
  });
});

describe('a shader held for a draw', () => {
  it('takes up its program once, and again after another took it', () => {
    const useProgram = vi.fn(), gl = new Proxy({ useProgram } as Record<string, unknown>, { get: (t, k: string) => (k in t ? t[k] : () => null) }) as unknown as WebGL2RenderingContext;
    const [a, b] = [0, 1].map(() => { const s = new LitShader(gl, new LitMaterial()); giveProgram(s); return s; });
    a.hold();
    a.use();
    a.use();
    expect(useProgram).toHaveBeenCalledTimes(1);
    b.use();
    a.use();
    expect(useProgram).toHaveBeenCalledTimes(3);
    a.hold();
    a.letGo();
    useProgram.mockClear();
    a.use();
    expect(useProgram).toHaveBeenCalledTimes(1);
  });
});

describe('VertexArray', () => {
  it('records again only when a buffer or the instances change', () => {
    const gl = { createVertexArray: () => ({}), bindVertexArray: vi.fn(), deleteVertexArray: vi.fn() };
    const array = new VertexArray(gl as any), record = vi.fn(), instances = {};
    const buffers = { position: {}, normal: null, uv: null, tangent: null, bitangent: null, indices: {}, indexType: 0 };
    array.bind(buffers, instances, record);
    array.bind(buffers, instances, record);
    expect(record).toHaveBeenCalledTimes(1);
    array.bind({ ...buffers, indices: {} }, instances, record);
    expect(record).toHaveBeenCalledTimes(2);
    expect(gl.deleteVertexArray).toHaveBeenCalledTimes(1);
    array.bind(buffers, null, record);
    expect(record).toHaveBeenCalledTimes(3);
  });
});

describe('LitShader maps', () => {
  it('are all bound before the draw, with a stand-in while one loads, which stays in the material', () => {
    const bound: [number, unknown][] = [];
    let unit = 0;
    const gl = new Proxy({
      TEXTURE0: 0, activeTexture: (u: number) => { unit = u; }, bindTexture: (_t: number, t: unknown) => bound.push([unit, t]),
      getUniformLocation: () => ({}), createTexture: () => ({ stand: 'in' }),
    } as Record<string, unknown>, { get: (t, k: string) => (k in t ? t[k] : /^[A-Z_0-9]+$/.test(k) ? 0 : () => null) });
    const material = new LitMaterial(), ready = {};
    const loading = { isImageLoaded: false, setGL: () => {}, load: vi.fn(async () => {}) };
    Object.assign(material, { mainTex: { isImageLoaded: true, glTexture: ready }, normalTex: loading });
    const shader = new LitShader(gl as any, material);
    giveProgram(shader);
    (shader as any).bindMaps();
    const last = new Map(bound);
    expect(last.get(0)).toBe(ready);
    expect([1, 3, 4, 5, 6].every((u) => !!last.get(u) && last.get(u) !== ready)).toBe(true);
    expect(last.has(2)).toBe(false); // the shadow atlas's unit
    expect(loading.load).toHaveBeenCalled();
    expect(material.normalTex).toBe(loading);
  });
});

describe('the opaque order', () => {
  class Ball extends RendererBehaviour {
    constructor(private readonly z: number, private readonly cut = false) { super(null as never); this.renderLayer = RenderLayer.OPAQUE; }
    override initialize(): boolean { return true; }
    override get alphaCutoutDraw(): boolean { return this.cut; }
    override worldBounds(out: Sphere): boolean { out.center[0] = out.center[1] = 0; out.center[2] = this.z; out.radius = 1; return true; }
  }

  it('is by where the meshes are, with the cut-out ones last', () => {
    const scene = new Scene();
    const add = (name: string, r: Ball) => { const e = new SceneEntity(name); e.addBehaviour(r); scene.addEntity(e); };
    add('far', new Ball(50)); add('leaves', new Ball(2, true)); add('near', new Ball(5)); add('middle', new Ball(20));
    const camera = new Camera();
    camera.initialize();
    const frame = FrameDataBuilder.build(scene, camera, 0, false);
    expect(frame.opaque.map((e) => e.name)).toEqual(['near', 'middle', 'far', 'leaves']);
  });
});

describe('A renderer without an entity (the editor\'s gizmos)', () => {
  it('sets no world matrices when its shader has none', () => {
    const r = new RendererBehaviour({} as any), setMat4 = vi.fn();
    Object.assign(r, { shader: { setMat4, setMat3: setMat4 } });
    expect(() => (r as any).setModelWorldMatrices()).not.toThrow();
    expect(setMat4).not.toHaveBeenCalled();
  });
});
