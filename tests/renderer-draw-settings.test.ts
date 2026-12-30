/** What a renderer may change for its own draw: its colour, its depth offset and its place among the transparent ones. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  Camera, DependencyManager, FrameDataBuilder, getInspectorSpec, Mesh, MeshData, MeshRendererBehaviour, MeshUpload, ParticleSystemBehaviour, RendererBehaviour,
  RenderLayer, Scene, SceneEntity, SpriteRendererBehaviour, SpriteShapeBehaviour, TilemapBehaviour, UnlitMaterial, UnlitShader,
} from '../src';

new DependencyManager().registerDependencies();

describe('Drawing', () => {
  const FILL = 0x8037;
  /** The state calls around a draw, in order. */
  const drawn = (set: (r: RendererBehaviour) => void) => {
    const calls: unknown[][] = [];
    const watched = ['colorMask', 'polygonOffset', 'enable', 'disable', 'drawElements'];
    const gl = new Proxy({}, {
      get: (_t, k: string) => (k === 'POLYGON_OFFSET_FILL' ? FILL : (...args: unknown[]) => { if (watched.includes(k)) calls.push([k, ...args]); }),
    }) as unknown as WebGL2RenderingContext;
    const r = new RendererBehaviour(gl);
    r.mesh = Object.assign(new Mesh(), { meshData: new MeshData([], [], [], [0, 1, 2]) });
    r.shader = { shaderProgram: {}, select: () => true, use() {}, release() {} } as any;
    r.gpuMesh.use(MeshUpload.none());
    set(r);
    calls.length = 0;
    r.draw();
    return calls.map(([name, ...args]) => (name === 'drawElements' ? 'draw' : [name, ...args]));
  };

  it('touches nothing by default', () => {
    expect(drawn(() => {})).toEqual(['draw']);
  });

  it('leaves its colour out, for its own draw only', () => {
    expect(drawn((r) => (r.writeColor = false))).toEqual([['colorMask', false, false, false, false], 'draw', ['colorMask', true, true, true, true]]);
  });

  it('offsets its depth, for its own draw only', () => {
    expect(drawn((r) => { r.depthOffsetFactor = 3; r.depthOffsetUnits = 2; })).toEqual([['enable', FILL], ['polygonOffset', 3, 2], 'draw', ['disable', FILL]]);
    expect(drawn((r) => (r.depthOffsetUnits = -1))).toContainEqual(['polygonOffset', 0, -1]);
  });
});

describe('sortOrder', () => {
  it('goes before the distance among the transparent ones', () => {
    class Layer extends RendererBehaviour {
      constructor(order: number) { super(null as never); this.renderLayer = RenderLayer.TRANSPARENT; this.sortOrder = order; }
      override initialize(): boolean { return true; }
    }
    const scene = new Scene();
    const add = (name: string, order: number, z: number) => {
      const e = new SceneEntity(name);
      e.addBehaviour(new Layer(order));
      e.transform.setLocalPosition(0, 0, z);
      e.transform.updateMatrices();
      scene.addEntity(e);
    };
    add('points', 30, 50); add('near core', 10, 2); add('lines', 20, 90); add('far core', 10, 20);
    const camera = new Camera();
    camera.initialize();
    expect(FrameDataBuilder.build(scene, camera, 0, false).transparent.map((e) => e.name)).toEqual(['far core', 'near core', 'lines', 'points']);
  });

  it('is not offered where a sorting layer decides', () => {
    for (const type of [SpriteRendererBehaviour, SpriteShapeBehaviour, TilemapBehaviour, ParticleSystemBehaviour]) {
      const spec = getInspectorSpec(type);
      expect(spec.namespace).toBe('renderer');
      expect(spec.fields['sortOrder'].hidden).toBe(true);
      expect(spec.fields['renderLayer']).toMatchObject({ header: 'Drawing' });
    }
    expect(getInspectorSpec(MeshRendererBehaviour).fields['sortOrder'].hidden).toBeUndefined();
  });
});

it('the draw settings are saved', () => {
  const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
  const r = new MeshRendererBehaviour(gl), back = new MeshRendererBehaviour(gl);
  r.shader = new UnlitShader(gl, new UnlitMaterial());
  Object.assign(r, { writeColor: false, depthOffsetFactor: 3, depthOffsetUnits: -2, sortOrder: 20 });
  back.fromJson(JSON.parse(JSON.stringify(r.toJsonObject())));
  expect(back).toMatchObject({ writeColor: false, depthOffsetFactor: 3, depthOffsetUnits: -2, sortOrder: 20 });
});
