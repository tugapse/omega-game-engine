/** Files saved when the depth settings were misspelt still open, alone, in prefabs and in animations. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { DepthFunction, MeshRendererBehaviour, PrefabOverrides, UnlitMaterial, UnlitShader } from '../src';
import { fakeGl } from './fake-gl';

const saved = () => {
  const r = new MeshRendererBehaviour(fakeGl().gl);
  r.shader = new UnlitShader(fakeGl().gl, new UnlitMaterial());
  Object.assign(r, { enableDepthTest: false, depthMode: DepthFunction.Always, writeToDepthBuffer: false });
  return { r, json: JSON.parse(JSON.stringify(r.toJsonObject())) };
};
/** As it was written before. */
const old = (json: any) => {
  const { enableDepthTest, depthMode, writeToDepthBuffer, ...rest } = json;
  return { ...rest, enableDephTest: enableDepthTest, dephMode: depthMode, writeToDephBuffer: writeToDepthBuffer };
};
const settings = (r: any) => [r.enableDepthTest, r.depthMode, r.writeToDepthBuffer];

describe('depth settings with their old names', () => {
  it('are read, and saved with the new ones', async () => {
    const { DependencyManager } = await import('../src');
    new DependencyManager().registerDependencies();
    const { r, json } = saved(), back = new MeshRendererBehaviour(fakeGl().gl);
    back.fromJson(old(json));
    expect(settings(back)).toEqual(settings(r));
    expect(JSON.stringify(back.toJsonObject())).not.toMatch(/[dD]eph[A-Z]/);
  });

  it('in a prefab are not changes of its instances', () => {
    const { json } = saved(), entity = (behaviour: any) => [{ uuid: 'e', behaviours: [behaviour] }] as any;
    expect(PrefabOverrides.compute(entity(old(json)), entity(json), (id) => id, 'e').changes).toEqual([]);
  });

  it('in the changes an entity keeps are saved with the new ones', async () => {
    const { SceneEntity } = await import('../src'), entity = new SceneEntity('Root');
    entity.fromJson({ ...entity.toJsonObject(), prefabOverrides: { ...PrefabOverrides.empty(), changes: [{ target: 'e', path: ['behaviours', 'b', 'dephMode'], value: 1 }] } });
    expect(entity.prefabOverrides!.changes[0].path).toEqual(['behaviours', 'b', 'depthMode']);
  });

  it('changed by an instance are changed still, whichever of the two is older', () => {
    const { json } = saved(), entity = (behaviour: any) => [{ uuid: 'e', behaviours: [behaviour] }] as any;
    const change = (name: string) => ({ ...PrefabOverrides.empty(), changes: [{ target: 'e', path: ['behaviours', json.uuid, name], value: true }] });
    for (const base of [json, old(json)]) for (const name of ['enableDephTest', 'enableDepthTest']) {
      const [{ behaviours }] = PrefabOverrides.apply(entity(base), change(name), (id) => id) as any;
      expect(behaviours[0].enableDepthTest).toBe(true);
      expect(behaviours[0]).not.toHaveProperty('enableDephTest');
    }
  });
});
