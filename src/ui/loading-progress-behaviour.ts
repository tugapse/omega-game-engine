// Shows how far the next scene is, on what its entity has: a bar, a text, an
// image filled in part. For the scene that is the game's loading screen.
import { defineInspector } from '../core/inspector/inspector-spec';
import { Scenes } from '../managers/scenes';
import { TextBehaviour } from '../text/text-behaviour';
import { UiBehaviour } from './ui-behaviour';
import { UiImage } from './ui-image';
import { UiProgress } from './ui-progress';
import { UiText } from './ui-text';

/** Seconds the bar takes to fill when nothing is loading. */
const TRIAL = 4;

export class LoadingProgressBehaviour extends UiBehaviour {
  static override instanciate(): LoadingProgressBehaviour {
    return new LoadingProgressBehaviour();
  }

  protected override _className = 'LoadingProgressBehaviour';

  static readonly inspector = defineInspector<LoadingProgressBehaviour>({
    namespace: 'ui',
    fields: {
      text: { label: 'Text', tooltip: 'What a text on this entity says: {percent} is how much is loaded (0 to 100) and {scene} the name of the scene' },
    },
  });

  /** What a text on the entity says, with `{percent}` and `{scene}`. */
  text = '{percent}%';

  private _time = 0;

  override get savedFields(): readonly string[] {
    return ['text'];
  }

  override update(elapsed: number): void {
    this._time += elapsed;
    // Played by itself, the scene shows what it will look like.
    this.show(Scenes.loading === null ? Math.min(1, (this._time % (TRIAL * 1.25)) / TRIAL) : Scenes.progress);
  }

  /**
   * Shows a part of the whole.
   * @param part From 0 to 1.
   */
  show(part: number): void {
    const says = this.text.replaceAll('{percent}', String(Math.floor(part * 100))).replaceAll('{scene}', Scenes.loading ?? '');
    for (const b of this.parent.behaviours) {
      if (b instanceof UiProgress) b.value = part * b.max;
      else if (b instanceof UiImage) b.amount = part;
      else if (b instanceof UiText || b instanceof TextBehaviour) b.text = says;
    }
  }
}
