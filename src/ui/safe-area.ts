// The part of a phone's screen without notches or rounded corners, as the page
// is told (env(safe-area-inset-*)). Zero everywhere else.
import type { UiSides } from './ui-layout';

const NONE: UiSides = { left: 0, top: 0, right: 0, bottom: 0 };

export class SafeArea {
  private static probe: HTMLElement | null = null;
  private static kept: UiSides = NONE;
  private static at = -Infinity;

  /** How much to leave at each side, in CSS pixels. Asked of the page at most twice a second. */
  static get insets(): UiSides {
    if (typeof document === 'undefined' || !document.body) return NONE;
    const now = performance.now();
    if (now - SafeArea.at < 500) return SafeArea.kept;
    SafeArea.at = now;
    if (!SafeArea.probe) {
      const e = (SafeArea.probe = document.createElement('div'));
      e.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;'
        + 'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
      document.body.appendChild(e);
    }
    const s = getComputedStyle(SafeArea.probe), px = (v: string) => parseFloat(v) || 0;
    return (SafeArea.kept = { left: px(s.paddingLeft), top: px(s.paddingTop), right: px(s.paddingRight), bottom: px(s.paddingBottom) });
  }
}
