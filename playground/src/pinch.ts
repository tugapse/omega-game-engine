type Point = { x: number; y: number };

/** Two fingers on the canvas: how much they spread since the last move, and how far they went together. */
export class Pinch {
  private readonly fingers = new Map<number, Point>();

  /** True while two fingers or more are down: a drag by one is not to be followed then. */
  get active(): boolean {
    return this.fingers.size > 1;
  }

  down(e: PointerEvent): void {
    if (e.pointerType === 'touch') this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  up(e: PointerEvent): void {
    this.fingers.delete(e.pointerId);
  }

  move(e: PointerEvent): { spread: number; dx: number; dy: number } | null {
    if (!this.fingers.has(e.pointerId)) return null;
    const before = this.span();
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = this.span();
    if (!before || !after) return null;
    return { spread: after.size / before.size, dx: after.x - before.x, dy: after.y - before.y };
  }

  private span(): (Point & { size: number }) | null {
    const [a, b] = this.fingers.values();
    if (!a || !b) return null;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
}
