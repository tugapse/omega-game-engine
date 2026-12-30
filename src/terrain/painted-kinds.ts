/** Something that grows, which the brush can paint by itself. */
export interface MarkedKind {
  /** What the painting calls it (1 to 255); none while it was never painted. */
  mark?: number;
}

const MOST = 255;

/**
 * Which tree, grass or rock was painted at a place. The plant mask says how
 * much grows there; this says of what, by the mark of an entry (or of a kind of
 * grass). Marks stay with their entry, so moving entries about changes nothing.
 */
export class PaintedKinds {
  /**
   * The one painted at a place.
   * @param mark What the ground says there, 0 for any.
   * @param kinds Those that grow.
   * @returns Its index, or -1 when any may grow there: also when the one painted is no longer among them.
   */
  static chosen(mark: number, kinds: readonly MarkedKind[]): number {
    return mark ? kinds.findIndex((k) => k.mark === mark) : -1;
  }

  /** A mark none of them has, or 0 when there is none left. */
  static free(kinds: readonly MarkedKind[]): number {
    const used = new Set(kinds.map((k) => k.mark));
    for (let mark = 1; mark <= MOST; mark++) if (!used.has(mark)) return mark;
    return 0;
  }

  /** A mark read from a file, or undefined. */
  static read(raw: unknown): number | undefined {
    return Number.isInteger(raw) && (raw as number) >= 1 && (raw as number) <= MOST ? (raw as number) : undefined;
  }
}
