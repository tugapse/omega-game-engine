/** The interface: rectangles, layouts, what is drawn, and who the pointer and the keys are for. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  Affine, DependencyManager, Font, Keybord, ObjectInstanciator, Pointer, QUAD_FLOATS, Scene, SceneEntity, UiAppear, UiBehaviour, UiButton, UiCanvas, UiFactory,
  UiImage, UiInteraction, UiKind, UiLayout, UiNode, UiRect, UiScroll, UiSlider, UiText, UiToggle, UiTweens,
} from '../src';
import { fakeGl } from './fake-gl';

const VIEW = { width: 1280, height: 720, density: 1, x: 0, y: 0, zoom: 1 };
const source = Font.source;
let gl: WebGL2RenderingContext;

beforeEach(() => {
  gl = fakeGl().gl;
  // Every character is half an em wide, lines are an em high.
  Font.source = { metrics: () => ({ ascent: 38.4, descent: 9.6 }), advance: (_f, t) => t.length * 24, draw: () => null };
  Font.clear();
});
afterEach(() => {
  Font.source = source;
  for (const c of [...UiInteraction.canvases]) UiInteraction.remove(c);
  for (const id of [...Pointer.active.keys()]) Pointer._up(id, 0, 0, 0);
});

const stage = (fields: Partial<UiCanvas> = {}) => {
  const scene = new Scene(), root = UiFactory.canvas(gl), canvas = root.getBehaviour(UiCanvas)!;
  Object.assign(canvas, fields);
  scene.addEntity(root);
  scene.isRunning = true;
  const add = (kind: UiKind, parent: SceneEntity = root, edit?: (rect: UiRect, e: SceneEntity) => void) => {
    const made = UiFactory.element(kind, kind);
    edit?.(made[0].getBehaviour(UiRect)!, made[0]);
    return UiFactory.addTo(scene, made, parent);
  };
  const at = (e: SceneEntity) => canvas.nodeOf(e)!;
  return { scene, root, canvas, add, at, fit: (view = VIEW) => canvas.fit(view) };
};
const boxOf = (n: UiNode) => [n.x, n.y, n.width, n.height];
const centre = (n: UiNode) => Affine.apply(n.matrix, n.width / 2, n.height / 2);
const click = ([x, y]: [number, number], type = 'mouse') => {
  Pointer._down(1, type, x, y, 0);
  const { overUi } = Pointer;
  Pointer._up(1, x, y, 10);
  return overUi;
};
const key = (name: string) => Keybord.router!({ key: name } as KeyboardEvent);

describe('rectangles', () => {
  it('go by their anchors, pivot and margins', () => {
    const r = new UiRect();
    r.size = { x: 100, y: 40 };
    expect(r.anchorTo('top-left', 10).boxIn(800, 600)).toEqual({ x: 10, y: 10, width: 100, height: 40 });
    expect(r.anchorTo('bottom-right', { x: 5, y: 8 }).boxIn(800, 600)).toEqual({ x: 695, y: 552, width: 100, height: 40 });
    expect(r.anchorTo('center').boxIn(800, 600)).toEqual({ x: 350, y: 280, width: 100, height: 40 });
    expect(r.anchorTo('stretch-top', 10).boxIn(800, 600)).toEqual({ x: 10, y: 10, width: 780, height: 40 });
    expect(r.anchorTo('stretch', 20).boxIn(800, 600)).toEqual({ x: 20, y: 20, width: 760, height: 560 });
  });

  it('stay where they are when their anchors change', () => {
    const r = new UiRect(), parent = { x: 800, y: 600 };
    Object.assign(r, { position: { x: 13, y: -40 }, size: { x: 120, y: 50 }, pivot: { x: 0.2, y: 1 } });
    const before = r.boxIn(800, 600);
    r.moveAnchors({ x: 0, y: 0.5 }, { x: 1, y: 1 }, parent);
    const after = r.boxIn(800, 600);
    for (const k of ['x', 'y', 'width', 'height'] as const) expect(after[k]).toBeCloseTo(before[k]);
    expect(r.boxIn(1000, 600).width).toBeCloseTo(before.width + 200);
  });
});

describe('canvas', () => {
  it('scales with the screen, by the width, the height or between', () => {
    const c = { scaling: 'scale' as const, reference: { x: 1000, y: 500 }, match: 0 };
    expect(UiCanvas.scaleFor(c, 2000, 500)).toBe(2);
    expect(UiCanvas.scaleFor({ ...c, match: 1 }, 2000, 500)).toBe(1);
    expect(UiCanvas.scaleFor({ ...c, match: 0.5 }, 2000, 500)).toBeCloseTo(Math.SQRT2);
    expect(UiCanvas.scaleFor({ ...c, scaling: 'constant' }, 2000, 500)).toBe(1);
  });

  it('keeps what is anchored in its corner on any screen', () => {
    const { add, at, fit, canvas } = stage();
    const e = add('panel', undefined, (r) => r.anchorTo('bottom-right', 10));
    for (const [width, height] of [[1280, 720], [390, 844], [2560, 1080]]) {
      fit({ ...VIEW, width, height });
      const n = at(e);
      expect([canvas.width - n.x - n.width, canvas.height - n.y - n.height].map((v) => +v.toFixed(6))).toEqual([10, 10]);
    }
  });

  it('finds the point under the pointer on a dense screen, and in the editor\'s own view', () => {
    const { canvas, fit } = stage({ scaling: 'constant' });
    fit({ width: 1600, height: 1200, density: 2, x: 100, y: 50, zoom: 0.5 });
    expect([canvas.width, canvas.height]).toEqual([800, 600]);
    expect(canvas.pointAt(50, 25)).toMatchObject({ x: 0, y: 0 });
    expect(canvas.pointAt(450, 325)).toMatchObject({ x: 800, y: 600 });
  });

  it('tells an editor where elements are, also of a canvas of the world', () => {
    const { add, at, canvas } = stage({ mode: 'world', worldSize: { x: 400, y: 200 } });
    const list = add('layout'), row = add('button', list);
    canvas.fit({ width: 400, height: 200, density: 1, x: 10, y: 20, zoom: 2 });
    expect([canvas.width, canvas.height, canvas.onScreen]).toEqual([400, 200, [2, 0, 0, 2, 10, 20]]);
    expect([at(list).inLayout, at(row).inLayout]).toEqual([false, true]);
    expect(at(row).room).toEqual({ x: 260, y: 320 });
    expect(at(row).space).toEqual(at(list).matrix);
  });

  it('leaves out what is hidden, and what is in it', () => {
    const { add, at, fit } = stage();
    const outer = add('panel'), inner = add('text', outer);
    fit();
    expect(at(inner).parent).toBe(at(outer));
    outer.active = false;
    fit();
    expect([at(outer), at(inner)]).toEqual([null, null]);
  });

  it('turns and fades an element with what is in it', () => {
    const { add, at, fit } = stage();
    const outer = add('panel', undefined, (r) => Object.assign(r, { opacity: 0.5, size: { x: 100, y: 100 } }));
    const inner = add('panel', outer, (r) => Object.assign(r.anchorTo('right'), { opacity: 0.5, size: { x: 0, y: 0 } }));
    outer.transform.setLocalRotation(0, 0, 90);
    fit();
    expect(at(inner).opacity).toBe(0.25);
    // Its right side is on top now.
    expect(Affine.apply(at(inner).matrix, 0, 0).map((v) => +v.toFixed(6))).toEqual([640, 310]);
  });
});

describe('layouts', () => {
  const item = (width: number, height: number, grow = 0) => ({ width, height, grow });

  it('put children in a row, sharing what is left', () => {
    const l = Object.assign(new UiLayout(), { direction: 'row', gap: 10, padding: { left: 5, top: 5, right: 5, bottom: 5 }, align: 'center' });
    const boxes = l.arrange([item(20, 10), item(20, 30, 1), item(20, 10, 3)], 200, 50);
    expect(boxes.map((b) => [b.x, b.y, b.width, b.height])).toEqual([[5, 20, 20, 10], [35, 10, 47.5, 30], [92.5, 20, 102.5, 10]]);
    expect(l.contentSize([item(20, 10), item(20, 30)], 0)).toEqual({ x: 60, y: 40 });
  });

  it('spread them, or keep them at an end', () => {
    const l = Object.assign(new UiLayout(), { gap: 0, padding: { left: 0, top: 0, right: 0, bottom: 0 }, justify: 'between' });
    expect(l.arrange([item(1, 10), item(1, 10), item(1, 10)], 10, 60).map((b) => b.y)).toEqual([0, 25, 50]);
    l.justify = 'end';
    expect(l.arrange([item(1, 10), item(1, 10)], 10, 60).map((b) => b.y)).toEqual([40, 50]);
  });

  it('fill a grid with as many columns as fit', () => {
    const l = Object.assign(new UiLayout(), { direction: 'grid', gap: 10, cell: { x: 50, y: 20 }, padding: { left: 0, top: 0, right: 0, bottom: 0 } });
    const items = Array.from({ length: 5 }, () => item(0, 0));
    expect(l.arrange(items, 170, 0).map((b) => [b.x, b.y])).toEqual([[0, 0], [60, 0], [120, 0], [0, 30], [60, 30]]);
    expect(l.contentSize(items, 170)).toEqual({ x: 170, y: 50 });
  });

  it('give an element the size of what is in it, text wrapped to its width', async () => {
    const { add, at, fit } = stage();
    const box = add('layout', undefined, (r, e) => {
      Object.assign(r, { size: { x: 116, y: 0 }, fitHeight: true });
      Object.assign(e.getBehaviour(UiLayout)!, { align: 'stretch', gap: 4 });
    });
    const text = add('text', box, (r, e) => {
      r.fitHeight = true;
      Object.assign(e.getBehaviour(UiText)!, { text: 'aaaa bbbb cccc', size: 20 });
    });
    add('panel', box, (r) => (r.size = { x: 10, y: 30 }));
    await Font.get(text.getBehaviour(UiText)!).whenReady();
    fit();
    // 100 wide: two words a line.
    expect(boxOf(at(text))).toEqual([8, 8, 100, 40]);
    expect(at(box).height).toBe(8 + 40 + 4 + 30 + 8);
  });
});

describe('scrolling', () => {
  const list = () => {
    const s = stage();
    const scroll = s.add('scroll', undefined, (r) => (r.size = { x: 200, y: 100 }));
    const rows = Array.from({ length: 5 }, () => s.add('button', scroll, (r) => (r.size = { x: 0, y: 40 })));
    s.fit();
    return { ...s, scroll, rows, behaviour: scroll.getBehaviour(UiScroll)! };
  };

  it('slides up to its ends and cuts what is outside', () => {
    const { behaviour, fit, at, rows, scroll } = list();
    expect(behaviour.content.y).toBe(8 + 5 * 40 + 4 * 8 + 8);
    expect(behaviour.scrollBy(0, 1e4)).toBe(true);
    expect(behaviour.offset.y).toBe(148);
    expect(behaviour.scrollBy(0, 10)).toBe(false);
    fit();
    expect(Affine.apply(at(rows[4]).matrix, 0, 40)[1]).toBeCloseTo(Affine.apply(at(scroll).matrix, 0, 92)[1]);
    expect(at(rows[0]).clip).toEqual([540, 310, 740, 410]);
  });

  it('takes a drag from the button under it', () => {
    const { behaviour, rows, at } = list();
    const clicked = vi.fn();
    rows[1].getBehaviour(UiButton)!.onClick.subscribe(clicked);
    const [x, y] = centre(at(rows[1]));
    Pointer._down(1, 'touch', x, y, 0);
    Pointer._move(1, x, y - 5, 10);
    expect(behaviour.offset.y).toBe(0);
    Pointer._move(1, x, y - 30, 20);
    expect(behaviour.offset.y).toBeGreaterThan(20);
    Pointer._up(1, x, y - 30, 30);
    expect(clicked).not.toHaveBeenCalled();
    expect(rows[1].getBehaviour(UiButton)!.pressed).toBe(false);
  });

  it('slides with the wheel, and keeps it from the game', () => {
    const { behaviour, rows, at } = list();
    const [x, y] = centre(at(rows[0]));
    expect(Pointer.router!.wheel(x, y, 0, 50)).toBe(true);
    expect(behaviour.offset.y).toBe(50);
    expect(Pointer.router!.wheel(5, 5, 0, 50)).toBe(false);
  });

  it('follows the focus', () => {
    const { behaviour, rows, canvas } = list();
    canvas.modal = true;
    for (let i = 0; i < 4; i++) key('ArrowDown');
    expect(UiInteraction.focused?.parent).toBe(rows[3]);
    expect(behaviour.offset.y).toBe(8 + 3 * 48 + 40 - 100);
  });
});

describe('the pointer', () => {
  it('clicks a button, tells its scripts, and is not the game\'s', () => {
    const { add, at, fit } = stage();
    const e = add('button'), clicked = vi.fn(), script = vi.fn();
    e.getBehaviour(UiButton)!.onClick.subscribe(clicked);
    e.behaviours.push({ className: 'Script', onUiClick: script, active: true, update() {}, destroy() {} } as never);
    fit();
    expect(click(centre(at(e)))).toBe(true);
    expect([clicked.mock.calls.length, script.mock.calls.length]).toEqual([1, 1]);
    expect(click([5, 5])).toBe(false);
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('forgets the elements of a canvas that goes away', () => {
    const left = stage(), right = stage();
    const e = left.add('button');
    left.fit();
    right.fit();
    UiInteraction.focus(e.getBehaviour(UiButton)!);
    left.canvas.destroy();
    expect(UiInteraction.focused).toBe(null);
    expect(UiInteraction.canvases).toEqual([right.canvas]);
  });

  it('does not click when it goes up elsewhere, or when the button is off', () => {
    const { add, at, fit } = stage();
    const e = add('button'), b = e.getBehaviour(UiButton)!, clicked = vi.fn(), released = vi.fn();
    b.onClick.subscribe(clicked);
    b.onRelease.subscribe(released);
    fit();
    const [x, y] = centre(at(e));
    Pointer._down(1, 'mouse', x, y, 0);
    expect(b.pressed).toBe(true);
    Pointer._up(1, 5, 5, 10);
    expect([clicked.mock.calls.length, released.mock.calls.length, b.pressed]).toEqual([0, 1, false]);
    b.interactable = false;
    expect(click([x, y])).toBe(true);
    expect(clicked).not.toHaveBeenCalled();
  });

  it('gives each finger its own element', () => {
    const { add, at, fit } = stage();
    const a = add('button', undefined, (r) => r.anchorTo('left')), b = add('button', undefined, (r) => r.anchorTo('right'));
    fit();
    Pointer._down(1, 'touch', ...centre(at(a)), 0);
    Pointer._down(2, 'touch', ...centre(at(b)), 0);
    Pointer._down(3, 'touch', 640, 100, 0);
    expect([a, b].map((e) => e.getBehaviour(UiButton)!.pressed)).toEqual([true, true]);
    expect([...Pointer.active.values()].map((p) => p.overUi)).toEqual([true, true, false]);
    Pointer._up(1, ...centre(at(a)), 5);
    expect([a, b].map((e) => e.getBehaviour(UiButton)!.pressed)).toEqual([false, true]);
  });

  it('goes to the canvas on top, and a modal one takes everything', () => {
    const under = stage(), e = under.add('button'), clicked = vi.fn();
    e.getBehaviour(UiButton)!.onClick.subscribe(clicked);
    const menu = UiFactory.canvas(gl), canvas = menu.getBehaviour(UiCanvas)!;
    under.scene.addEntity(menu);
    canvas.order = 1;
    under.fit();
    canvas.fit(VIEW);
    const p = centre(under.at(e));
    click(p);
    expect(clicked).toHaveBeenCalledTimes(1);
    canvas.modal = true;
    expect(click(p)).toBe(true);
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('does nothing while the scene is being edited', () => {
    const { add, at, fit, scene } = stage();
    const e = add('button');
    fit();
    scene.isRunning = false;
    expect(click(centre(at(e)))).toBe(false);
  });

  it('drags a slider in steps', () => {
    const { add, at, fit } = stage();
    const e = add('slider', undefined, (r) => (r.size = { x: 220, y: 20 })), s = e.getBehaviour(UiSlider)!, changed = vi.fn();
    Object.assign(s, { min: 0, max: 10, step: 1, value: 0 });
    s.onChange.subscribe(changed);
    fit();
    const [x, y] = Affine.apply(at(e).matrix, 10, 10);
    Pointer._down(1, 'mouse', x, y, 0);
    Pointer._move(1, x + 71, y, 5);
    expect(s.value).toBe(4);
    Pointer._move(1, x + 900, y + 300, 6);
    expect(s.value).toBe(10);
    expect(changed.mock.calls).toEqual([[4], [10]]);
  });

  it('takes one of a group of choices', () => {
    const { add, at, fit } = stage();
    const choices = ['top', 'center', 'bottom'].map((a) => add('toggle', undefined, (r, e) => {
      r.anchorTo(a as 'top');
      e.getBehaviour(UiToggle)!.group = 'g';
    }));
    fit();
    const on = () => choices.map((c) => c.getBehaviour(UiToggle)!.on);
    click(centre(at(choices[0])));
    click(centre(at(choices[2])));
    expect(on()).toEqual([false, false, true]);
    click(centre(at(choices[2])));
    expect(on()).toEqual([false, false, true]);
  });
});

describe('the keys', () => {
  it('move through a menu only while it is modal', () => {
    const { add, fit, canvas } = stage();
    const [a, b, c] = ['left', 'center', 'right'].map((p) => add('button', undefined, (r) => r.anchorTo(p as 'left')));
    const clicked = vi.fn();
    b.getBehaviour(UiButton)!.onClick.subscribe(clicked);
    fit();
    expect(key('ArrowRight')).toBe(false);
    canvas.modal = true;
    expect(key('w')).toBe(false);
    key('ArrowRight');
    expect(UiInteraction.focused?.parent).toBe(a);
    key('ArrowRight');
    expect(key('Enter')).toBe(true);
    expect(clicked).toHaveBeenCalledTimes(1);
    key('Tab');
    expect(UiInteraction.focused?.parent).toBe(c);
    key('Tab');
    expect(UiInteraction.focused?.parent).toBe(a);
  });
});

describe('movement', () => {
  it('takes numbers to others, and a new one takes over', async () => {
    const t = new UiTweens(), o = { opacity: 0, position: { x: 0, y: 10 } };
    const first = t.to(o, { opacity: 1, position: { y: 0 } }, 1, 'linear');
    t.update(0.5);
    expect([o.opacity, o.position.y]).toEqual([0.5, 5]);
    const second = t.to(o, { opacity: 0 }, 1, 'linear');
    t.update(0.5);
    expect([o.opacity, o.position.y]).toEqual([0.25, 0]);
    expect(await first).toBe(true);
    t.stop(o);
    expect(await second).toBe(false);
  });

  it('every easing starts at 0 and ends at 1', () => {
    for (const e of ['linear', 'easeIn', 'easeOut', 'easeInOut', 'back', 'bounce'] as const) {
      expect(UiTweens.ease(e, 0)).toBeCloseTo(0);
      expect(UiTweens.ease(e, 1)).toBeCloseTo(1);
    }
  });

  it('an element comes in again after being hidden', () => {
    const a = Object.assign(new UiAppear(), { duration: 1, offset: { x: 0, y: 10 }, ease: 'linear' });
    expect(a.at(5, 1)).toMatchObject({ y: 10, opacity: 0 });
    expect(a.at(5.5, 2)!.y).toBeCloseTo(5);
    expect(a.at(6, 3)).toBeNull();
    expect(a.at(9, 100)!.y).toBe(10);
  });
});

describe('images', () => {
  it('fit their box', () => {
    const box = { x: 0, y: 0, width: 100, height: 100 };
    expect(UiImage.fitted('contain', box, 200, 100).box).toEqual({ x: 0, y: 25, width: 100, height: 50 });
    expect(UiImage.fitted('cover', box, 200, 100).uv).toEqual([0.25, 0, 0.75, 1]);
    expect(UiImage.fitted('stretch', box, 200, 100)).toEqual({ box, uv: [0, 0, 1, 1] });
  });
});

describe('saving', () => {
  it('every kind of element can be made from its name and reads back what it saved', () => {
    new DependencyManager().registerDependencies();
    const kinds: UiKind[] = ['panel', 'text', 'image', 'button', 'progress', 'toggle', 'slider', 'layout', 'scroll', 'input'];
    const behaviours = kinds.flatMap((k) => UiFactory.element(k, k)).flatMap((e) => e.behaviours as UiBehaviour[]).concat(new UiAppear());
    expect(new Set(behaviours.map((b) => b.className)).size).toBe(12);
    for (const b of behaviours) {
      // A colour gets a new id every time it is made.
      const plain = (v: UiBehaviour) => JSON.parse(JSON.stringify(v.toJsonObject(), (k, x) => (k === 'uuid' ? undefined : x)));
      const json = plain(b);
      for (const field of b.savedFields) expect(json, `${b.className}.${field}`).toHaveProperty(field);
      const read = ObjectInstanciator.instanciateObjectFromJsonData<UiBehaviour>(json.className, [gl])!;
      read.fromJson(json);
      expect(plain(read)).toEqual(json);
    }
  });

  it('a canvas too, with nothing of a renderer', () => {
    const c = new UiCanvas(gl);
    Object.assign(c, { mode: 'world', order: 3, worldSize: { x: 50, y: 60 } });
    const json = JSON.parse(JSON.stringify(c.toJsonObject()));
    expect([json.shader, json.mesh]).toEqual([undefined, undefined]);
    const read = new UiCanvas(gl);
    read.fromJson(json);
    expect([read.mode, read.order, read.worldSize, read.isEmpty]).toEqual(['world', 3, { x: 50, y: 60 }, false]);
  });
});

describe('drawing', () => {
  it('draws parents before children and a list\'s bar over its rows', () => {
    const { add, canvas, fit } = stage();
    const scroll = add('scroll', undefined, (r) => (r.size = { x: 200, y: 100 }));
    for (let i = 0; i < 4; i++) add('panel', scroll, (r) => (r.size = { x: 0, y: 40 }));
    fit();
    (canvas as any).paint();
    const batch = (canvas as any)._painter.batch, heights = Array.from({ length: batch.count }, (_, i) => Math.round(batch.data[i * QUAD_FLOATS + 7]));
    expect(heights).toEqual([100, 40, 40, 40, 40, 50]);
  });
});
