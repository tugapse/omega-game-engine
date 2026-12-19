// The interface: a HUD, a menu with every kind of element, and a panel in the world.
import {
  Color, CubePrimitive, DirectionalLight, SceneEntity, Transform, UiAppear, UiButton, UiCanvas, UiFactory, UiKind, UiLayout, UiPanel, UiProgress,
  UiRect, UiSlider, UiText, UiToggle,
} from '../../../src';
import { Ctx, DemoScene, meshEntity } from '../kit';

let score: UiText, life: UiProgress, menu: SceneEntity, cube: SceneEntity, world: UiText, clicks = 0;
let many: SceneEntity[] = [];

function add(ctx: Ctx, kind: UiKind, text: string, parent: SceneEntity, edit?: (rect: UiRect, e: SceneEntity) => void): SceneEntity {
  const made = UiFactory.element(kind, text);
  edit?.(made[0].getBehaviour(UiRect)!, made[0]);
  return UiFactory.addTo(ctx.scene, made, parent);
}

function buildMenu(ctx: Ctx): void {
  menu = UiFactory.canvas(ctx.gl, 'Menu');
  const canvas = menu.getBehaviour(UiCanvas)!;
  canvas.order = 10;
  canvas.modal = true;
  menu.active = false;
  ctx.scene.addEntity(menu);
  add(ctx, 'panel', 'Veil', menu, (r, e) => {
    r.anchorTo('stretch');
    Object.assign(e.getBehaviour(UiPanel)!, { color: new Color(0, 0, 0, 0.5), radius: 0 });
  });
  const box = add(ctx, 'layout', 'Box', menu, (r, e) => {
    r.size = { x: 380, y: 0 };
    r.fitHeight = true;
    Object.assign(e.getBehaviour(UiLayout)!, { gap: 14, align: 'stretch', padding: { left: 24, top: 20, right: 24, bottom: 24 } });
    e.addBehaviour(Object.assign(new UiPanel(), { gradient: 'vertical', radius: 16, border: 1 }));
    e.addBehaviour(Object.assign(new UiAppear(), { scale: 0.9, ease: 'back' }));
  });
  add(ctx, 'text', 'Paused', box, (_r, e) => Object.assign(e.getBehaviour(UiText)!, { size: 34, align: 'center', weight: 700 }));
  const resume = add(ctx, 'button', 'Resume', box);
  resume.getBehaviour(UiButton)!.onClick.subscribe(() => (menu.active = false));
  add(ctx, 'toggle', 'Music', box).getBehaviour(UiToggle)!.look = 'switch';
  add(ctx, 'toggle', 'Shadows', box).getBehaviour(UiToggle)!.on = true;
  add(ctx, 'slider', 'Volume', box).getBehaviour(UiSlider)!.onChange.subscribe((v) => (life.value = v));
  add(ctx, 'input', 'Your name', box);
  const list = add(ctx, 'scroll', 'List', box, (r) => (r.size = { x: 0, y: 130 }));
  for (let i = 1; i <= 12; i++) add(ctx, 'button', `Level ${i}`, list, (r) => (r.size = { x: 0, y: 38 }));
  add(ctx, 'button', 'Not yet', box).getBehaviour(UiButton)!.interactable = false;
}

export const uiScene: DemoScene = {
  id: 'ui',
  title: 'Interface',
  subtitle: 'HUD, menu, lists, a panel in the world',
  view: { yaw: 0.4, pitch: 0.25, distance: 9, target: [0, 1.5, 0] },
  build(ctx) {
    many = [];
    clicks = 0;
    ctx.setSky(0.35, 0.5, 0.7);
    const sun = new DirectionalLight('Sun');
    sun.transform.setLocalRotation(50, 30, 0);
    ctx.scene.addEntity(sun);
    meshEntity(ctx, 'Floor', new CubePrimitive(), { position: [0, -0.5, 0], scale: [40, 1, 40], color: [0.4, 0.45, 0.4] });
    cube = meshEntity(ctx, 'Cube', new CubePrimitive(), { position: [0, 1, 0], scale: 1.5, color: [0.8, 0.4, 0.2] });

    const hud = UiFactory.addTo(ctx.scene, [UiFactory.canvas(ctx.gl, 'HUD')]);
    score = add(ctx, 'text', '0', hud, (r, e) => {
      r.anchorTo('top', { x: 0, y: 16 });
      Object.assign(e.getBehaviour(UiText)!, { size: 44, weight: 700, align: 'center', outline: 3 });
    }).getBehaviour(UiText)!;
    life = add(ctx, 'progress', 'Life', hud, (r) => r.anchorTo('bottom', { x: 0, y: 24 })).getBehaviour(UiProgress)!;
    for (const [i, size] of [12, 13, 14, 16, 20].entries()) {
      add(ctx, 'text', `${size} px: Ação rápida 0123`, hud, (r, e) => {
        r.anchorTo('bottom-right', { x: 16, y: 16 + i * 26 });
        Object.assign(e.getBehaviour(UiText)!, { size, align: 'right' });
      });
    }
    add(ctx, 'button', 'Menu', hud, (r) => r.anchorTo('bottom-left', 16)).getBehaviour(UiButton)!.onClick.subscribe(() => (menu.active = true));

    const sign = UiFactory.canvas(ctx.gl, 'Sign', 'world');
    sign.transform.setLocalPosition(3, 2, 0);
    sign.transform.setLocalRotation(0, 10, 0);
    ctx.scene.addEntity(sign);
    const panel = add(ctx, 'panel', 'Back', sign, (r) => r.anchorTo('stretch'));
    world = add(ctx, 'text', 'In the world', panel, (r) => r.anchorTo('top', 16)).getBehaviour(UiText)!;
    add(ctx, 'button', 'Press me', panel, (r) => r.anchorTo('bottom', 24)).getBehaviour(UiButton)!.onClick.subscribe(() => (world.text = `Pressed ${++clicks}`));
    buildMenu(ctx);

    ctx.ui.group('Interface');
    ctx.ui.check('300 labels changing', false, (on) => {
      if (!many.length) {
        const group = UiFactory.addTo(ctx.scene, [new SceneEntity('Many', new Transform())], hud);
        for (let i = 0; i < 300; i++) {
          many.push(add(ctx, 'text', 'x', group, (r, e) => {
            r.anchorTo('top-left', { x: 250 + (i % 10) * 80, y: 70 + Math.floor(i / 10) * 18 });
            r.size = { x: 80, y: 18 };
            e.getBehaviour(UiText)!.size = 14;
          }));
        }
      }
      for (const e of many) e.active = on;
    });
  },
  update(dt, time) {
    cube.transform.rotate(0, dt * 40, 0);
    score.text = `${Math.floor(time * 10)}`;
    many.forEach((e, i) => e.active && (e.getBehaviour(UiText)!.text = (time * 10 + i).toFixed(1)));
  },
};
