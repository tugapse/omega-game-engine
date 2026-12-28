// The characters a scene's texts need, drawn before anyone sees them: also those
// of texts still hidden, which a script may show as soon as the scene starts.
import type { SceneEntity } from '../entities/entity';
import { Font } from './font';
import { TextLayout } from './text-layout';
import type { TextStyle } from './text-style';

/** Scores and clocks change to any of them. */
const DIGITS = '0123456789';

export class TextPreparation {
  /**
   * Draws the characters missing, for as long as a frame takes.
   * @param entities The scene's entities, shown or not.
   * @returns False when some are left for the next frame.
   */
  static step(entities: Iterable<SceneEntity>): boolean {
    for (const entity of entities) {
      for (const b of entity.behaviours) if (TextPreparation.isText(b) && !TextPreparation.draw(b)) return false;
    }
    return true;
  }

  private static draw(style: TextStyle): boolean {
    const font = Font.get(style);
    // Its file is waited for like any other.
    if (!font.ready) return true;
    for (const character of new Set([...TextLayout.characters(style.text), ...DIGITS])) {
      if (character !== '\n' && !font.glyph(character)) return false;
    }
    return true;
  }

  private static isText(behaviour: object): behaviour is TextStyle {
    const b = behaviour as Partial<TextStyle>;
    return typeof b.text === 'string' && typeof b.font === 'string' && typeof b.lineSpacing === 'number';
  }
}
