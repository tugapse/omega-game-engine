// Water under a sky that changes with the time of day: what it mirrors, and
// how the waves, the depth and the foam change it.
import { Color, CubePrimitive, DirectionalLight, SceneEntity, SkyboxRenderer, SkyboxShader, WaterBehaviour } from '../../../src';
import { DemoScene, meshEntity } from '../kit';

let advance: ((dt: number) => void) | null = null;

export const waterScene: DemoScene = {
  id: 'water',
  title: 'Water',
  subtitle: 'the sky mirrored in it',
  view: { yaw: 0, pitch: 0.12, distance: 40, target: [0, 2, 0] },
  build(ctx) {
    const { gl, scene, ui, setSky } = ctx;
    setSky(0.6, 0.7, 0.8);
    const sky = new SceneEntity('Sky'), skybox = new SkyboxRenderer(gl);
    skybox.lightsScene = true;
    sky.addBehaviour(skybox);
    scene.addEntity(sky);

    const sun = new DirectionalLight('Sun');
    scene.addEntity(sun);

    const entity = new SceneEntity('Water'), water = new WaterBehaviour(gl);
    entity.addBehaviour(water);
    entity.transform.setLocalScale(300, 1, 300);
    scene.addEntity(entity);

    const box = (position: [number, number, number], size: [number, number, number], color: Color) =>
      meshEntity(ctx, 'Box', new CubePrimitive(), { position, color }).transform.setLocalScale(...size);
    box([0, -6, 0], [300, 1, 300], new Color(0.7, 0.62, 0.45));
    box([-8, 1, -4], [4, 8, 4], new Color(0.8, 0.3, 0.2));
    box([9, 0, -10], [6, 4, 6], new Color(0.5, 0.5, 0.55));

    const day = new Color(0.25, 0.5, 0.95), dusk = new Color(0.3, 0.25, 0.5), night = new Color(0.01, 0.015, 0.05);
    const haze = new Color(0.75, 0.82, 0.9), glow = new Color(1, 0.5, 0.2), dark = new Color(0.02, 0.03, 0.07);
    let hour = 15, running = false;
    const apply = () => {
      const turn = ((hour - 6) / 12) * Math.PI, height = Math.sin(turn);
      const x = Math.cos(turn) * 0.3, z = -Math.max(Math.abs(Math.cos(turn)), 0.2);
      const shader = skybox.shader as SkyboxShader;
      const up = Math.min(Math.max(height * 2, 0), 1), down = Math.min(Math.max(-height * 4, 0), 1);
      const at = (a: Color, b: Color, c: Color) => Color.lerp(Color.lerp(b, a, up), c, down);
      shader.material.skyColor = at(day, dusk, night);
      shader.material.horizonColor = at(haze, glow, dark);
      shader.sun.useSun = true;
      shader.sun.sunDirection.set(x, height, z);
      shader.stars.useStars = true;
      shader.clouds.useClouds = clouds;
      shader.clouds.wheatherCondition = 0.4;
      sun.transform.setLocalPosition(x * 50, Math.max(height, 0.02) * 50, z * 50);
      sun.transform.lookAt([0, 0, 0]);
      const light = Math.max(height, 0);
      sun.color = new Color(1.2 * light + 0.02, 1.1 * light + 0.02, light + 0.03, 1);
    };
    let clouds = true;
    apply();
    advance = (dt) => {
      if (!running) return;
      hour = (hour + dt) % 24;
      apply();
    };

    ui.group('Sky');
    ui.slider('Hour', hour, 0, 24, 0.1, (v) => { hour = v; apply(); });
    ui.check('Time passes', running, (v) => (running = v));
    ui.check('Clouds', clouds, (v) => { clouds = v; apply(); });
    ui.check('Lights the scene', skybox.lightsScene, (v) => (skybox.lightsScene = v));
    ui.slider('Sky light', 1, 0, 4, 0.05, (v) => (skybox.lightIntensity.value = v));
    ui.group('Water');
    ui.select('Mirrors', water.reflectionSource, [['scene', 'sky and scene'], ['sky', 'the sky'], ['color', 'a colour']], (v) => (water.reflectionSource = v));
    ui.slider('Reflection', water.reflection, 0, 1, 0.01, (v) => (water.reflection = v));
    ui.slider('Waves', water.waveHeight, 0, 2, 0.01, (v) => (water.waveHeight = v));
    ui.slider('Ripples', water.ripples, 0, 2, 0.01, (v) => (water.ripples = v));
    ui.group('Under water');
    ui.slider('Strength', water.underwater, 0, 1, 0.01, (v) => (water.underwater = v));
    ui.slider('Sight', water.underwaterSight, 1, 100, 1, (v) => (water.underwaterSight = v));
    ui.slider('Sway', water.underwaterSway, 0, 2, 0.01, (v) => (water.underwaterSway = v));
    ui.slider('Caustics', water.caustics, 0, 2, 0.01, (v) => (water.caustics = v));
    ui.slider('Sun rays', water.sunRays, 0, 2, 0.01, (v) => (water.sunRays = v));
  },
  update: (dt) => advance?.(dt),
  dispose: () => void (advance = null),
};
