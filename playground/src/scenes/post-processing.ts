// Full-screen effects: glowing balls and thin bars at dusk, a volume for the
// whole scene and another for the inside of a red box.
import { AntiAliasing, Color, CubePrimitive, DirectionalLight, LitMaterial, MeshRendererBehaviour, PostProcessVolume, SceneEntity, SpherePrimitive, ToneMapping } from '../../../src';
import { DemoScene, hsv, meshEntity } from '../kit';

export const postProcessingScene: DemoScene = {
  id: 'post-processing',
  title: 'Post-processing',
  subtitle: 'bloom, colours, vignette, smooth edges',
  view: { yaw: 0.35, pitch: 0.2, distance: 14, target: [0, 1.6, 0] },
  build(ctx) {
    const { scene, ui, setSky } = ctx, { settings } = scene.renderPipeline;
    setSky(0.12, 0.14, 0.22);
    const sun = new DirectionalLight('Sun');
    sun.transform.setLocalPosition(8, 12, 10);
    sun.transform.lookAt([0, 0, 0]);
    sun.color = new Color(0.9, 0.85, 0.8, 0.6);
    scene.addEntity(sun);

    const cube = new CubePrimitive(), ball = new SpherePrimitive();
    meshEntity(ctx, 'Ground', cube, { position: [0, -0.5, 0], scale: [30, 0.5, 30], color: [0.4, 0.42, 0.45], roughness: 1, specular: 0 });
    for (let i = 0; i < 6; i++) {
      const e = meshEntity(ctx, 'Glowing ball', ball, { position: [-5 + i * 2, 1, 0], scale: 0.6, color: [1, 1, 1] });
      const m = e.getBehaviour(MeshRendererBehaviour)!.shader!.material as LitMaterial, c = hsv(i * 60, 0.75, 1), k = 2.6;
      m.color = new Color(c.r * k, c.g * k, c.b * k);
      meshEntity(ctx, 'Ball', ball, { position: [-5 + i * 2, 0.6, 3], scale: 0.6, color: hsv(i * 60, 0.6, 0.9) });
    }
    for (let i = 0; i < 9; i++)
      meshEntity(ctx, 'Bar', cube, { position: [-6 + i * 1.5, 2.6, -3], scale: [0.04, 2.6, 0.04], rotation: [0, 0, i * 5 - 20], color: [0.9, 0.9, 0.95] });

    const whole = new SceneEntity('Look'), look = new PostProcessVolume();
    whole.addBehaviour(look);
    scene.addEntity(whole);
    for (const name of ['bloom', 'vignette'] as const) look.setEffect(name, {});

    // A place with a mood of its own: walk the camera into it.
    const place = new SceneEntity('Red place'), red = new PostProcessVolume();
    place.addBehaviour(red);
    place.transform.setLocalPosition(0, 2, 0);
    place.transform.setLocalScale(8, 6, 8);
    Object.assign(red, { isGlobal: false, priority: 1, blend: 3 });
    red.setEffect('grading', { temperature: 0.6, saturation: 0.4, shadows: new Color(1, 0.5, 0.5) });
    scene.addEntity(place);

    settings.toneMapping = ToneMapping.ACES;
    settings.antiAliasing = AntiAliasing.Fxaa;
    ui.group('Picture');
    ui.check('Smooth edges', true, (v) => (settings.antiAliasing = v ? AntiAliasing.Fxaa : AntiAliasing.None));
    ui.check('Effects', true, (v) => (whole.active = place.active = v));
    ui.group('Bloom');
    ui.slider('Intensity', look.bloom.intensity, 0, 3, 0.05, (v) => (look.bloom.intensity = v));
    ui.slider('Threshold', look.bloom.threshold, 0, 4, 0.05, (v) => (look.bloom.threshold = v));
    ui.slider('Scatter', look.bloom.scatter, 0, 1, 0.01, (v) => (look.bloom.scatter = v));
    ui.group('Colours');
    const grade = (key: 'exposure' | 'temperature' | 'tint' | 'saturation' | 'contrast') => (v: number) => { look.grading.enabled = true; look.grading[key] = v; };
    ui.slider('Exposure', 0, -3, 3, 0.05, grade('exposure'));
    ui.slider('Temperature', 0, -1, 1, 0.01, grade('temperature'));
    ui.slider('Tint', 0, -1, 1, 0.01, grade('tint'));
    ui.slider('Saturation', 1, 0, 2, 0.01, grade('saturation'));
    ui.slider('Contrast', 1, 0.5, 2, 0.01, grade('contrast'));
    ui.group('Lens');
    ui.slider('Vignette', look.vignette.intensity, 0, 1, 0.01, (v) => (look.vignette.intensity = v));
    ui.slider('Aberration', 0, 0, 1, 0.01, (v) => look.setEffect('aberration', { intensity: v }));
    ui.slider('Grain', 0, 0, 1, 0.01, (v) => look.setEffect('grain', { intensity: v }));
  },
};
