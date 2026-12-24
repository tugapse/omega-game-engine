---
title: Interface
---

# Interface

Scores, life bars, menus and buttons are entities as well: a canvas, and the elements inside it. They are drawn over the game, or on a surface in the world.

## A score and a life bar

`UiFactory` makes each kind of element with the size and look it starts with.

```ts
import { UiFactory, UiKind, UiProgress, UiRect, UiText, SceneEntity } from 'omega-game-engine';

const hud = UiFactory.addTo(scene, [UiFactory.canvas(gl, 'HUD')]);

/** An element inside another, and its rectangle placed by `place`. */
function addElement(kind: UiKind, text: string, parent: SceneEntity, place?: (rect: UiRect) => void): SceneEntity {
  const made = UiFactory.element(kind, text); // the element, and what is inside it
  place?.(made[0].getBehaviour(UiRect)!);
  return UiFactory.addTo(scene, made, parent);
}

const score = addElement('text', '0', hud, (rect) => rect.anchorTo('top-right', 24)).getBehaviour(UiText)!;
score.size = 40;
score.align = 'right';

const life = addElement('progress', 'Life', hud, (rect) => rect.anchorTo('bottom', { x: 0, y: 24 })).getBehaviour(UiProgress)!;
life.max = 100;

score.text = '120'; // at any time
life.value = 75;
```

`anchorTo` holds an element to a side, a corner or the centre of its parent, so it stays there on every screen. `'stretch'` fills the parent.

## A pause menu

```ts
import { Color, Scenes, UiButton, UiCanvas, UiLayout, UiPanel, UiSlider, UiToggle, Sound } from 'omega-game-engine';

const menu = UiFactory.canvas(gl, 'Menu');
const canvas = menu.getBehaviour(UiCanvas)!;
canvas.order = 10; // over the HUD
canvas.modal = true; // the game gets no keys and no presses meanwhile
menu.active = false;
UiFactory.addTo(scene, [menu]);

const box = addElement('layout', 'Box', menu, (rect) => {
  rect.anchorTo('center');
  rect.size = { x: 360, y: 0 };
  rect.fitHeight = true; // as high as what is in it
});
Object.assign(box.getBehaviour(UiLayout)!, { gap: 14, align: 'stretch', padding: { left: 24, top: 24, right: 24, bottom: 24 } });
box.addBehaviour(Object.assign(new UiPanel(), { color: new Color(0.1, 0.1, 0.15, 0.95), radius: 16 }));

const click = (text: string, run: () => void) =>
  addElement('button', text, box).getBehaviour(UiButton)!.onClick.subscribe(run);

click('Go on', () => (menu.active = false));
click('Start again', () => void Scenes.load(Scenes.current!));
addElement('slider', 'Volume', box).getBehaviour(UiSlider)!.onChange.subscribe((value) => Sound.setVolume('master', value));

const sound = addElement('toggle', 'Sound', box).getBehaviour(UiToggle)!;
sound.on = true;
sound.onChange.subscribe((on) => (Sound.muted = !on));

menu.active = true; // open it
```

A modal menu can also be used with the arrow keys and a gamepad. The elements are `panel`, `text`, `image`, `button`, `progress`, `toggle`, `slider`, `layout`, `scroll` and `input`.

## Movement

Any number of an object can go to another over time:

```ts
const entrance = box.getBehaviour(UiRect)!;
entrance.opacity = 0;
canvas.tweens.to(entrance, { opacity: 1, position: { y: 0 } }, 0.3, 'easeOut');
canvas.tweens.to(life, { value: 20 }, 0.5);
```

`to` gives a promise that is true when it got there. For an element that always comes in the same way, add a `UiAppear` to it.

## In the world

A canvas in the world is a panel things can be behind, and that can be pressed:

```ts
const sign = UiFactory.canvas(gl, 'Sign', 'world');
sign.transform.setLocalPosition(3, 2, 0);
UiFactory.addTo(scene, [sign]);
addElement('button', 'Open the gate', sign, (rect) => rect.anchorTo('center'));
```

For a name over a character, a `TextBehaviour` is enough:

```ts
import { TextBehaviour } from 'omega-game-engine';

const tag = new SceneEntity('Name');
const label = new TextBehaviour(gl);
label.text = 'Ana';
label.size = 0.4; // metres
label.faceCamera = true;
tag.addBehaviour(label);
tag.transform.setLocalPosition(0, 2.2, 0);
scene.addEntity(tag);
```

## Good to know

- Canvases are laid out for a screen of 1920 × 1080 and grow with the real one: `scaling`, `reference` and `match` of `UiCanvas` change that.
- `safeArea` keeps clear of a phone's camera.
- `font` takes the name of a font of the browser, or the address of a font file.
