/** The longest wait for a frame (ms): a hidden tab has none. */
const LONGEST = 250;

/**
 * Resolves after the next frame is drawn and before the one that follows. What
 * is drawn on the canvas then is not seen: the frame that follows covers it.
 */
export function betweenFrames(): Promise<void> {
  return new Promise((resolve) => {
    let waiting = true;
    const go = () => {
      if (!waiting) return;
      waiting = false;
      clearTimeout(timer);
      setTimeout(resolve, 0);
    };
    const timer = setTimeout(go, LONGEST);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go);
    else go();
  });
}
