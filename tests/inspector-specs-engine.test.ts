import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { ColorMaterial, getInspectorSpec, InstancedMeshRendererBehaviour, LitMaterial, MeshRendererBehaviour, RenderLayer } from '../src';

describe("the engine's inspector specs", () => {
  it('give a renderer subclass its parents fields, in their sections', () => {
    const spec = getInspectorSpec(InstancedMeshRendererBehaviour);
    expect(spec.namespace).toBe('renderer');
    expect(spec.fields['renderLayer']).toMatchObject({ header: 'Drawing', enum: RenderLayer });
    expect(spec.fields['receiveShadows']).toMatchObject({ header: 'Shadows and reflections', order: 1 });
    expect(spec.fields['tipShade']).toMatchObject({ header: 'Instances', range: { min: 0, max: 1, step: 0.01 } });
    expect(spec.fields['materialHandle']).toEqual({ hidden: true });
    expect(getInspectorSpec(MeshRendererBehaviour).fields['tipShade']).toBeUndefined();
  });

  it('give a lit material the colour of every material and its own sliders', () => {
    const spec = getInspectorSpec(new LitMaterial());
    expect(spec.namespace).toBe('material');
    expect(spec.fields['color']).toMatchObject({ header: 'Surface', label: 'Colour' });
    expect(spec.fields['roughness']?.range).toEqual({ min: 0, max: 1, step: 0.01 });
    expect(getInspectorSpec(ColorMaterial).fields['roughness']).toBeUndefined();
  });
});
