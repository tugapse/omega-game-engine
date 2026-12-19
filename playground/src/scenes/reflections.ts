// What materials reflect: a row of balls from smooth to rough, of plastic and
// of metal, outside under the sky and in a room with a reflection probe.
import { Color, CubePrimitive, DirectionalLight, LitMaterial, MeshData, MeshRendererBehaviour, PointLight, ReflectionProbe, SceneEntity, SkyboxRenderer, SkyboxShader, SpherePrimitive } from '../../../src';
import { DemoScene, meshEntity, MeshOptions } from '../kit';

export const reflectionsScene: DemoScene = {
  id: 'reflections',
  title: 'Reflections',
  subtitle: 'the sky, metals, a room with a probe',
  view: { yaw: 0, pitch: 0.15, distance: 16, target: [0, 2, 0] },
  build(ctx) {
    const { gl, scene, ui, setSky } = ctx;
    setSky(0.6, 0.7, 0.8);
    const sky = new SceneEntity('Sky'), skybox = new SkyboxRenderer(gl);
    skybox.lightsScene = true;
    sky.addBehaviour(skybox);
    scene.addEntity(sky);
    const shader = skybox.shader as SkyboxShader;
    shader.material.skyColor = new Color(0.2, 0.45, 0.9);
    shader.clouds.useClouds = true;
    shader.clouds.wheatherCondition = 0.4;
    shader.clouds.cloudSpeed = 0;
    const sun = new DirectionalLight('Sun');
    sun.transform.setLocalPosition(10, 20, 15);
    sun.transform.lookAt([0, 0, 0]);
    scene.addEntity(sun);

    const materials: LitMaterial[] = [];
    const add = (name: string, data: MeshData, options: MeshOptions, reflection = 0, metallic = 0) => {
      // The engine's cube and ball are 2 m across.
      const size = options.scale ?? 1, scale: MeshOptions['scale'] = typeof size === 'number' ? size / 2 : [size[0] / 2, size[1] / 2, size[2] / 2];
      const e = meshEntity(ctx, name, data, { ...options, scale }), m = e.getBehaviour(MeshRendererBehaviour)!.shader!.material as LitMaterial;
      Object.assign(m, { reflection, metallic });
      if (reflection) materials.push(m);
      return e;
    };
    const cube = new CubePrimitive(), ball = new SpherePrimitive();
    add('Ground', cube, { position: [0, -0.5, 0], scale: [80, 1, 80], color: [0.35, 0.4, 0.3], roughness: 1, specular: 0 });
    for (let i = 0; i < 6; i++) {
      const roughness = Math.max(i / 5, 0.01);
      add('Plastic', ball, { position: [-6.25 + i * 2.5, 1, 0], scale: 2, color: [0.6, 0.08, 0.06], roughness }, 1);
      add('Metal', ball, { position: [-6.25 + i * 2.5, 3.5, -1], scale: 2, color: [0.95, 0.75, 0.4], roughness }, 1, 1);
    }

    // The room: 10 x 6 x 10 m, open to the front.
    const [x, z] = [22, -2];
    add('Floor', cube, { position: [x, 0.01, z], scale: [10, 0.2, 10], color: [0.5, 0.5, 0.5], roughness: 0.08 }, 1);
    add('Back', cube, { position: [x, 3, z - 5], scale: [10, 6, 0.2], color: [0.85, 0.85, 0.8], roughness: 1, specular: 0 });
    add('Left', cube, { position: [x - 5, 3, z], scale: [0.2, 6, 10], color: [0.9, 0.1, 0.1], roughness: 1, specular: 0 });
    add('Right', cube, { position: [x + 5, 3, z], scale: [0.2, 6, 10], color: [0.1, 0.75, 0.15], roughness: 1, specular: 0 });
    add('Roof', cube, { position: [x, 6, z], scale: [10, 0.2, 10], color: [0.9, 0.9, 0.9], roughness: 1, specular: 0 });
    add('Mirror ball', ball, { position: [x, 1.3, z - 1], scale: 2.2, color: [1, 1, 1], roughness: 0.01 }, 1, 1);
    add('White', cube, { position: [x + 2.8, 0.8, z], scale: 1.4, color: [0.9, 0.9, 0.9], roughness: 1, specular: 0 });
    const lamp = new PointLight('Lamp');
    lamp.transform.setLocalPosition(x, 5, z);
    scene.addEntity(lamp);

    const entity = new SceneEntity('Probe'), probe = new ReflectionProbe();
    entity.transform.setLocalPosition(x, 3, z);
    entity.transform.setLocalScale(10, 6, 10);
    probe.blend.value = 0.5;
    entity.addBehaviour(probe);
    scene.addEntity(entity);

    ui.group('Reflections');
    ui.slider('Reflection', 1, 0, 1, 0.01, (v) => materials.forEach((m) => (m.reflection = v)));
    ui.check('Probe', true, (v) => (entity.active = v));
    ui.slider('Probe light', 0, 0, 1, 0.05, (v) => (probe.ambient.value = v));
    ui.buttons([['Take again', () => probe.capture()], ['See the room', () => { ctx.orbit.target[0] = x; ctx.orbit.target[1] = 2.5; }]]);
  },
};
