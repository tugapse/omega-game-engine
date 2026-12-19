// Moving between elements without a pointer: which one is next in a direction,
// and the gamepad's buttons and stick.
import { Affine } from '../core/quads/affine';
import type { UiDirectionKey } from './ui-control';
import type { UiNode } from './ui-node';

/** Holding the stick goes on to the next element after this long, then this often (s). */
const FIRST_REPEAT = 0.4, REPEAT = 0.13;
const STICK = 0.55;
/** Buttons of the standard gamepad: A, and the four of the cross. */
const SUBMIT = 0;
const CROSS: [number, UiDirectionKey][] = [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];

export class UiNavigation {
  private static held: UiDirectionKey | null = null;
  private static wait = 0;
  private static submitting = false;

  /**
   * The nearest element in a direction; those beside the way there count as farther.
   * @param from Where the focus is.
   * @param nodes Where it can go.
   * @param key The direction.
   */
  static next(from: UiNode, nodes: readonly UiNode[], key: UiDirectionKey): UiNode | null {
    const [ax, ay] = UiNavigation.centre(from), across = key === 'left' || key === 'right', sign = key === 'left' || key === 'up' ? -1 : 1;
    let best: UiNode | null = null, least = Infinity;
    for (const node of nodes) {
      if (node === from) continue;
      const [bx, by] = UiNavigation.centre(node), along = (across ? bx - ax : by - ay) * sign, aside = Math.abs(across ? by - ay : bx - ax);
      if (along <= 1e-3) continue;
      const score = along + aside * 2.5;
      if (score < least) {
        least = score;
        best = node;
      }
    }
    return best;
  }

  /** Reads the gamepads: called once per frame. */
  static update(elapsed: number, move: (key: UiDirectionKey) => void, submit: () => void): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let key: UiDirectionKey | null = null, pressed = false;
    for (const pad of pads) {
      if (!pad?.connected) continue;
      pressed ||= !!pad.buttons[SUBMIT]?.pressed;
      key ??= CROSS.find(([b]) => pad.buttons[b]?.pressed)?.[1] ?? null;
      const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
      if (!key && Math.max(Math.abs(x), Math.abs(y)) > STICK) {
        key = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';
      }
    }
    if (pressed && !UiNavigation.submitting) submit();
    UiNavigation.submitting = pressed;
    if (key !== UiNavigation.held) {
      UiNavigation.held = key;
      UiNavigation.wait = FIRST_REPEAT;
      if (key) move(key);
    } else if (key && (UiNavigation.wait -= elapsed) <= 0) {
      UiNavigation.wait = REPEAT;
      move(key);
    }
  }

  private static centre(node: UiNode): [number, number] {
    return Affine.apply(node.matrix, node.width / 2, node.height / 2);
  }
}
