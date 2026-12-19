// Text: signs in the world, near and far, with outlines and shadows.
import { Color, CubePrimitive, DirectionalLight, SceneEntity, TextBehaviour } from '../../../src';
import { Ctx, DemoScene, meshEntity } from '../kit';

let texts: TextBehaviour[] = [];
let counter: TextBehaviour;

function sign(ctx: Ctx, fields: Partial<TextBehaviour>, x: number, y: number, z: number): TextBehaviour {
  const e = new SceneEntity('Sign');
  const t = new TextBehaviour(ctx.gl);
  Object.assign(t, fields);
  e.addBehaviour(t);
  e.transform.setLocalPosition(x, y, z);
  ctx.scene.addEntity(e);
  texts.push(t);
  return t;
}

export const textScene: DemoScene = {
  id: 'text',
  title: 'Text',
  subtitle: 'Signs in the world, near and far',
  view: { yaw: 0, pitch: 0.12, distance: 9, target: [0, 2, 0] },
  build(ctx) {
    texts = [];
    ctx.setSky(0.25, 0.3, 0.4);
    const sun = new DirectionalLight('Sun');
    sun.transform.setLocalRotation(50, 30, 0);
    ctx.scene.addEntity(sun);
    meshEntity(ctx, 'Floor', new CubePrimitive(), { position: [0, -0.5, 0], scale: [60, 1, 60], color: [0.4, 0.42, 0.4] });
    sign(ctx, { text: 'Olá, maçã! Ação única: já é pôr do sol', size: 0.6, weight: 700, outline: 0.04, shadow: true, shadowOffset: { x: 0.04, y: 0.05 } }, 0, 3.6, 0);
    sign(ctx, { text: 'A serif text that goes on in the next line when it is wider than four metres.', font: 'Georgia', size: 0.3, maxWidth: 4, align: 'left', color: new Color(1, 0.85, 0.5) }, -4, 2.2, 0);
    sign(ctx, { text: 'Always\nfacing you', faceCamera: true, size: 0.35, color: new Color(0.5, 1, 0.7) }, 3, 1.6, 0);
    sign(ctx, { text: 'Huge', size: 4, weight: 800, color: new Color(0.9, 0.3, 0.3) }, 0, 4, -14);
    counter = sign(ctx, { text: '0', size: 0.5, font: 'monospace' }, 0, 0.8, 0);
    ctx.ui.group('Text');
    ctx.ui.slider('Outline', 0.04, 0, 0.1, 0.005, (v) => (texts[0].outline = v));
    ctx.ui.check('Shadow', true, (v) => (texts[0].shadow = v));
  },
  update(_dt, time) {
    counter.text = `t = ${time.toFixed(2)}`;
  },
};
