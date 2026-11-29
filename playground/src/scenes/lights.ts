// Lights: a sun, three coloured point lights going round, a searchlight
// sweeping the floor, and materials from matte to shiny to see them on.
import {
  Color, CubePrimitive, DirectionalLight, Light, PointLight, SpherePrimitive, SpotLight, UnlitMaterial, UnlitShader,
  MeshRendererBehaviour, Mesh, SceneEntity,
} from '../../../src';
import { Ctx, DemoScene, capsuleData, coneData, cylinderData, hsv, meshEntity, vaseData } from '../kit';

let sun: DirectionalLight;
let ambient: Light;
let spot: SpotLight;
let spotBulb: SceneEntity;
const points: { light: PointLight; bulb: SceneEntity; phase: number; hue: number }[] = [];
const state = { sunPitch: 50, sunYaw: -35, orbit: true, orbitSpeed: 0.6, orbitRadius: 7, sweep: true, pointPower: 1.5 };
let angle = 0;

/** A small glowing ball that shows where a light is (unlit, so it is always bright). */
function bulb(ctx: Ctx, color: Color, radius = 0.25): SceneEntity {
  const e = new SceneEntity('Bulb');
  e.transform.setLocalScale(radius, radius, radius);
  const m = new UnlitMaterial();
  m.color = color;
  const r = new MeshRendererBehaviour(ctx.gl);
  r.mesh = new Mesh();
  r.mesh.meshData = new SpherePrimitive(1, 16, 10);
  r.shader = new UnlitShader(ctx.gl, m);
  r.receiveShadows = false;
  e.addBehaviour(r);
  ctx.scene.addEntity(e);
  return e;
}

function aimSun(): void {
  sun.transform.setLocalRotation(state.sunPitch, state.sunYaw, 0);
}

export const lightsScene: DemoScene = {
  id: 'lights',
  title: 'Lights',
  subtitle: 'Sun, point lights, spot light, shadows',
  view: { yaw: 0.6, pitch: 0.42, distance: 26, target: [0, 1.5, 0] },

  build(ctx) {
    points.length = 0;
    ctx.setSky(0.05, 0.06, 0.09);

    ambient = new Light('Ambient');
    ambient.color = new Color(0.12, 0.13, 0.17, 1);
    ctx.scene.addEntity(ambient);

    sun = new DirectionalLight('Sun');
    sun.color = new Color(1, 0.93, 0.82, 0.6);
    sun.castShadows = true;
    aimSun();
    ctx.scene.addEntity(sun);

    // Floor and a back wall.
    meshEntity(ctx, 'Floor', new CubePrimitive(), { position: [0, -0.5, 0], scale: [16, 0.5, 16], color: [0.55, 0.56, 0.6], roughness: 0.8, specular: 0.15 });
    meshEntity(ctx, 'Wall', new CubePrimitive(), { position: [0, 4, -12], scale: [16, 4.5, 0.4], color: [0.45, 0.47, 0.52], roughness: 0.9, specular: 0.1 });

    // A row of spheres from matte to shiny.
    const sphere = new SpherePrimitive(1, 40, 24);
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      meshEntity(ctx, `Sphere ${i}`, sphere, { position: [-7.5 + i * 3, 1, 4], color: [0.85, 0.85, 0.88], roughness: 1 - t * 0.98, specular: 0.1 + t * 0.9 });
    }
    // Shapes in the middle, for shadows.
    meshEntity(ctx, 'Cube', new CubePrimitive(), { position: [-4, 1.2, -2], scale: 1.2, rotation: [0, 30, 0], color: [0.9, 0.35, 0.3] });
    meshEntity(ctx, 'Cylinder', cylinderData(), { position: [-0.5, 1.5, -3], scale: [0.8, 1.5, 0.8], color: [0.3, 0.6, 0.95] });
    meshEntity(ctx, 'Cone', coneData(), { position: [3, 1.25, -1.5], scale: [1, 1.25, 1], color: [0.95, 0.8, 0.3] });
    meshEntity(ctx, 'Capsule', capsuleData(), { position: [6, 1.6, -4], scale: 0.8, color: [0.4, 0.85, 0.5] });
    meshEntity(ctx, 'Vase', vaseData(), { position: [1.5, 0, 1], scale: 1.4, color: [0.85, 0.5, 0.9], roughness: 0.15, specular: 0.9 });
    // Pillars for the spot light to sweep across.
    for (let i = 0; i < 5; i++) meshEntity(ctx, `Pillar ${i}`, new CubePrimitive(), { position: [-8 + i * 4, 2, -8], scale: [0.4, 2, 0.4], color: [0.8, 0.8, 0.8] });

    // Three point lights.
    [10, 130, 250].forEach((hue, i) => {
      const light = new PointLight(`Point ${i}`);
      light.color = hsv(hue, 0.75, 1, state.pointPower);
      light.range = 14;
      light.castShadows = i === 0;
      ctx.scene.addEntity(light);
      points.push({ light, bulb: bulb(ctx, hsv(hue, 0.6, 1)), phase: (i / 3) * Math.PI * 2, hue });
    });

    // A searchlight high up at the back.
    spot = new SpotLight('Spot');
    spot.color = new Color(1, 0.97, 0.9, 4);
    spot.range = 40;
    spot.coneAngles.inner = 12;
    spot.coneAngles.outer = 18;
    spot.castShadows = true;
    spot.transform.setLocalPosition(0, 9, 10);
    ctx.scene.addEntity(spot);
    spotBulb = bulb(ctx, new Color(1, 1, 0.9, 1), 0.3);
    spotBulb.transform.setLocalPosition(0, 9, 10);

    const ui = ctx.ui;
    ui.group('Ambient');
    ui.slider('Intensity', ambient.color.a, 0, 2, 0.05, (v) => (ambient.color.a = v));
    ui.group('Sun');
    ui.check('On', true, (v) => (sun.color.a = v ? 0.6 : 0));
    ui.slider('Intensity', sun.color.a, 0, 3, 0.05, (v) => (sun.color.a = v));
    ui.slider('Height (°)', state.sunPitch, 5, 90, 1, (v) => { state.sunPitch = v; aimSun(); });
    ui.slider('Direction (°)', state.sunYaw, -180, 180, 1, (v) => { state.sunYaw = v; aimSun(); });
    ui.check('Shadows', sun.castShadows, (v) => (sun.castShadows = v));
    ui.group('Point lights');
    ui.check('Orbiting', state.orbit, (v) => (state.orbit = v));
    ui.slider('Speed', state.orbitSpeed, 0, 3, 0.05, (v) => (state.orbitSpeed = v));
    ui.slider('Radius', state.orbitRadius, 1, 12, 0.5, (v) => (state.orbitRadius = v));
    ui.slider('Intensity', state.pointPower, 0, 6, 0.1, (v) => { state.pointPower = v; for (const p of points) p.light.color.a = v; });
    ui.slider('Range', 14, 2, 40, 1, (v) => { for (const p of points) p.light.range = v; });
    ui.check('Shadow (1st)', true, (v) => (points[0].light.castShadows = v));
    ui.group('Spot light');
    ui.check('Sweeping', state.sweep, (v) => (state.sweep = v));
    ui.slider('Intensity', spot.color.a, 0, 10, 0.1, (v) => (spot.color.a = v));
    ui.slider('Cone (°)', spot.coneAngles.outer, 4, 60, 1, (v) => { spot.coneAngles.outer = v; spot.coneAngles.inner = v * 0.65; });
    ui.check('Shadows', spot.castShadows, (v) => (spot.castShadows = v));
  },

  update(dt, time) {
    if (state.orbit) angle += dt * state.orbitSpeed;
    for (const p of points) {
      const a = angle + p.phase;
      const x = Math.cos(a) * state.orbitRadius, z = Math.sin(a) * state.orbitRadius;
      const y = 2.2 + Math.sin(a * 2) * 0.8;
      p.light.transform.setLocalPosition(x, y, z);
      p.bulb.transform.setLocalPosition(x, y, z);
    }
    // The searchlight looks at a point going back and forth across the floor.
    const t = state.sweep ? time * 0.5 : 0;
    spot.transform.lookAt([Math.sin(t) * 9, 0, -4 + Math.cos(t * 0.7) * 3]);
  },
};
