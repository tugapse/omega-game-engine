// Ready-made elements: the entities and behaviours of a button, a bar, a list.
// Each call gives the entities it made, the element itself first, linked to each
// other; `addTo` puts them in a scene.
import { Color } from '../core/color';
import { Transform } from '../core/transform';
import { SceneEntity } from '../entities/entity';
import type { Scene } from '../entities/scene';
import { UiBehaviour } from './ui-behaviour';
import { UiButton } from './ui-button';
import { UiCanvas } from './ui-canvas';
import { UiImage } from './ui-image';
import { UiInput } from './ui-input';
import { UiLayout } from './ui-layout';
import { UiPanel } from './ui-panel';
import { UiProgress } from './ui-progress';
import { UiRect } from './ui-rect';
import { UiScroll } from './ui-scroll';
import { UiSlider } from './ui-slider';
import { UiText } from './ui-text';
import { UiToggle } from './ui-toggle';

export type UiKind = 'panel' | 'text' | 'image' | 'button' | 'progress' | 'toggle' | 'slider' | 'layout' | 'scroll' | 'input';

export class UiFactory {
  /** A canvas for the screen, or for the world. */
  static canvas(gl: WebGL2RenderingContext, name = 'Canvas', mode: UiCanvas['mode'] = 'screen'): SceneEntity {
    const entity = new SceneEntity(name, new Transform()), canvas = new UiCanvas(gl);
    canvas.mode = mode;
    entity.addBehaviour(canvas);
    return entity;
  }

  /** An element of a kind, with the size and the look it starts with. */
  static element(kind: UiKind, name: string, text = name): SceneEntity[] {
    switch (kind) {
      case 'panel': return [UiFactory.entity(name, [320, 200], new UiPanel())];
      case 'text': return [UiFactory.entity(name, [240, 40], Object.assign(new UiText(), { text }))];
      case 'image': return [UiFactory.entity(name, [128, 128], new UiImage())];
      case 'progress': return [UiFactory.entity(name, [240, 20], new UiProgress())];
      case 'slider': return [UiFactory.entity(name, [240, 24], new UiSlider())];
      case 'button': {
        const look = Object.assign(new UiPanel(), { color: new Color(0.2, 0.45, 0.85), radius: 10 });
        const button = UiFactory.entity(name, [200, 52], look, new UiButton());
        return [button, UiFactory.label(button, text, { align: 'center', weight: 600 })];
      }
      case 'toggle': {
        const toggle = UiFactory.entity(name, [220, 28], new UiToggle());
        return [toggle, UiFactory.label(toggle, text, { size: 20 }, 62)];
      }
      case 'layout': return [UiFactory.entity(name, [260, 320], new UiLayout())];
      case 'scroll': {
        const layout = Object.assign(new UiLayout(), { align: 'stretch' });
        return [UiFactory.entity(name, [300, 320], new UiPanel(), layout, new UiScroll())];
      }
      case 'input': {
        const look = Object.assign(new UiPanel(), { color: new Color(0, 0, 0, 0.45), border: 1 });
        return [UiFactory.entity(name, [280, 48], look, Object.assign(new UiInput(), { placeholder: text }))];
      }
    }
  }

  /**
   * Puts entities in a scene, the first one under another.
   * @param scene The scene.
   * @param entities What a factory call gave.
   * @param parent Where the first one goes.
   */
  static addTo(scene: Scene, entities: readonly SceneEntity[], parent: SceneEntity | null = null): SceneEntity {
    if (parent) entities[0].transform.setParent(parent.transform);
    for (const entity of entities) scene.addEntity(entity);
    return entities[0];
  }

  /** An entity with a rectangle and behaviours. */
  static entity(name: string, [width, height]: [number, number], ...behaviours: UiBehaviour[]): SceneEntity {
    const entity = new SceneEntity(name, new Transform()), rect = new UiRect();
    rect.size = { x: width, y: height };
    entity.addBehaviour(rect);
    for (const b of behaviours) entity.addBehaviour(b);
    return entity;
  }

  /** A text that fills its parent, from a distance of its left side. */
  private static label(parent: SceneEntity, text: string, look: Partial<UiText>, left = 0): SceneEntity {
    const entity = UiFactory.entity('Label', [0, 0], Object.assign(new UiText(), { text, ...look }));
    const rect = entity.getBehaviour(UiRect)!;
    rect.anchorTo('stretch');
    rect.size.x = -left;
    rect.position.x = left / 2;
    entity.transform.setParent(parent.transform);
    return entity;
  }
}
