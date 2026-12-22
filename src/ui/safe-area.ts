/**
 * @fileoverview Provides utility for determining the safe area insets of a device screen,
 * accounting for notches and rounded corners, by probing the DOM environment.
 * @module SafeArea
 */
// The part of a phone's screen without notches or rounded corners, as the page
// is told (env(safe-area-inset-*)). Zero everywhere else.
import type { UiSides } from './ui-layout';

/**
 * @type {UiSides}
 * Represents zero padding on all sides.
 */
const NONE: UiSides = { left: 0, top: 0, right: 0, bottom: 0 };

/**
 * Manages the retrieval of safe area insets from the browser environment.
 * It probes the DOM once to measure the padding provided by environment variables.
 */
export class SafeArea {
  private static probe: HTMLElement | null = null;
  private static kept: UiSides = NONE;
  private static at = -Infinity;

  /**
   * Retrieves the safe area insets for the current viewport.
   * This method probes the DOM at most twice per second to prevent performance impact.
   *
   * @returns {UiSides} An object containing the padding values (left, top, right, bottom) in CSS pixels.
   */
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