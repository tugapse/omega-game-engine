/** The engine's own shaders link one program for all who draw alike, and none sees what another set in it. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { LitMaterial, LitShader, ParticleShader, Shader, ShaderVariant, SpriteShader, UnlitMaterial, UnlitShader } from '../src';

/** A context that links anything and keeps the uniforms of each program. */
function recordingGl() {
  const linked: object[] = [], deleted: object[] = [], values = new Map<object, Map<string, unknown>>();
  let current: object = {};
  const set = (at: { name: string }, value: unknown) => values.get(current)!.set(at.name, value);
  const list = (at: { name: string }, value: ArrayLike<number>) => set(at, Array.from(value));
  const gl = new Proxy({
    createShader: () => ({}), getShaderParameter: () => true, getProgramParameter: () => true,
    createProgram: () => { const p = {}; values.set(p, new Map()); return p; },
    linkProgram: (p: object) => linked.push(p), deleteProgram: (p: object) => deleted.push(p),
    useProgram: (p: object) => { current = p; }, getUniformBlockIndex: () => 0xffffffff, INVALID_INDEX: 0xffffffff,
    getUniformLocation: (_p: object, name: string) => ({ name }),
    uniform1f: set, uniform1i: set, uniform2fv: list, uniform3fv: list, uniform4fv: list,
  } as Record<string, unknown>, { get: (t, k: string) => (k in t ? t[k] : /^[A-Z_0-9]+$/.test(k) ? 1 : () => null) });
  return { gl: gl as unknown as WebGL2RenderingContext, linked, deleted, of: (s: Shader) => values.get(s.shaderProgram!)! };
}

const lit = (gl: WebGL2RenderingContext) => new LitShader(gl, new LitMaterial());

describe('programs of the engine\'s own shaders', () => {
  it('are linked once for each kind, also when they start together', async () => {
    const { gl, linked } = recordingGl();
    const shaders = [lit(gl), lit(gl), new UnlitShader(gl, new UnlitMaterial()), new UnlitShader(gl, new UnlitMaterial()),
      new SpriteShader(gl, new UnlitMaterial()), new SpriteShader(gl, new UnlitMaterial()), new ParticleShader(gl, new UnlitMaterial()), new ParticleShader(gl, new UnlitMaterial())];
    await Promise.all(shaders.map((s) => s.initialize()));
    expect(linked).toHaveLength(4);
    expect(new Set(shaders.map((s) => s.shaderProgram)).size).toBe(4);
  });

  it('are apart for other defines, other contexts, other sources and other classes', async () => {
    const { gl, linked } = recordingGl(), other = recordingGl();
    class Mine extends LitShader {}
    const skinned = lit(gl), changed = lit(gl);
    skinned.setDefine('SKINNED', true);
    changed.fragUri = new UnlitShader(gl, new UnlitMaterial()).fragUri;
    await Promise.all([lit(gl), skinned, changed, new Mine(gl, new LitMaterial()), new Mine(gl, new LitMaterial()), lit(other.gl)].map((s) => s.initialize()));
    expect(linked).toHaveLength(5);
    expect(other.linked).toHaveLength(1);
  });

  it('outlive the shaders, and a define changes only the shader that gets it', async () => {
    const { gl, linked, deleted } = recordingGl(), a = lit(gl), b = lit(gl), c = lit(gl);
    await Promise.all([a, b, c].map((s) => s.initialize()));
    const program = b.shaderProgram;
    a.destroy();
    c.setDefine('ALPHA_CUT', true);
    await vi.waitFor(() => expect(c.initialized && c.shaderProgram !== program).toBe(true));
    expect([b.shaderProgram === program, linked.length, deleted.length]).toEqual([true, 2, 0]);
  });
});

describe('uniforms in a shared program', () => {
  it('that a shader never set are zero for it, whatever another set', async () => {
    const { gl, of } = recordingGl(), foggy = lit(gl), plain = lit(gl);
    await Promise.all([foggy.initialize(), plain.initialize()]);
    const draw = (s: Shader, colour: number[], fog?: number) => {
      s.use();
      if (fog) { s.setInt('u_fogEnabled', fog); s.setVec3('u_FogColor', [1, 2, 3]); }
      s.setVec4('u_matColor', colour as any);
      return ['u_fogEnabled', 'u_FogColor', 'u_matColor'].map((n) => of(s).get(n));
    };
    for (let frame = 0; frame < 3; frame++) {
      expect(draw(foggy, [1, 0, 0, 1], 1)).toEqual([1, [1, 2, 3], [1, 0, 0, 1]]);
      expect(draw(plain, [0, 1, 0, 1])).toEqual([0, [0, 0, 0], [0, 1, 0, 1]]);
      expect(draw(plain, [0, 0, 1, 1])).toEqual([0, [0, 0, 0], [0, 0, 1, 1]]);
    }
  });

  it('are set right by a shader that skips use()', async () => {
    const { gl, of } = recordingGl(), a = lit(gl), b = lit(gl);
    await Promise.all([a.initialize(), b.initialize()]);
    a.setFloat('u_metallic', 1);
    b.setFloat('u_roughness', 0.5);
    expect([of(b).get('u_metallic'), of(b).get('u_roughness')]).toEqual([0, 0.5]);
  });
});

describe('one shader for renderers of every kind', () => {
  const skinned = ShaderVariant.of('SKINNED');

  it('has a program for each variant, and uniforms go to the one selected', async () => {
    const { gl, linked, of } = recordingGl(), shader = lit(gl);
    await Promise.all([shader.initialize(), shader.initialize(skinned), shader.initialize(skinned)]);
    expect(linked).toHaveLength(2);
    expect(shader.select(ShaderVariant.plain)).toBe(true);
    shader.setFloat('u_metallic', 1);
    const plain = of(shader);
    expect(shader.select(skinned)).toBe(true);
    shader.setFloat('u_metallic', 0.5);
    expect([plain.get('u_metallic'), of(shader).get('u_metallic')]).toEqual([1, 0.5]);
  });

  it('compiles a variant the first time it is asked for, and stays with the one before meanwhile', async () => {
    const { gl, linked } = recordingGl(), shader = lit(gl);
    await shader.initialize();
    const before = shader.shaderProgram;
    expect([shader.select(skinned), shader.shaderProgram === before]).toEqual([false, true]);
    await vi.waitFor(() => expect(shader.select(skinned)).toBe(true));
    expect([linked.length, shader.shaderProgram !== before]).toEqual([2, true]);
  });

  it('compiles again every variant it has, and once more for a change made meanwhile', async () => {
    const { gl, linked } = recordingGl(), shader = lit(gl);
    shader.setDefine('A', true);
    expect(linked).toHaveLength(0);
    await Promise.all([shader.initialize(), shader.initialize(skinned)]);
    const before = shader.shaderProgram;
    shader.setDefine('A', false);
    shader.setDefine('B', true);
    expect(shader.shaderProgram).toBe(before);
    await vi.waitFor(() => expect(shader.shaderProgram).not.toBe(before));
    await shader.initialize(skinned);
    expect([shader.defines, shader.isReady(skinned)]).toEqual([['B'], true]);
  });

  it('frees the programs that are only its own, and leaves the textures of its material', async () => {
    class Mine extends LitShader {}
    const { gl, deleted } = recordingGl(), shader = new Mine(gl, new LitMaterial()), destroy = vi.fn();
    await Promise.all([shader.initialize(), shader.initialize(skinned)]);
    shader.material.mainTex = { destroy } as never;
    shader.destroy();
    expect([deleted.length, destroy.mock.calls.length, shader.initialized]).toEqual([2, 0, false]);
  });

  it('that does not compile again goes on with the program it had', async () => {
    class Mine extends LitShader {}
    const { gl } = recordingGl(), shader = new Mine(gl, new LitMaterial());
    await shader.initialize();
    const before = shader.shaderProgram, error = vi.spyOn(console, 'error').mockImplementation(() => {});
    Object.assign(gl, { getShaderParameter: () => false });
    expect(await (shader as any).rebuildPrograms()).toBe(false);
    expect(shader.shaderProgram).toBe(before);
    error.mockRestore();
  });
});
