/**
 * Values a game sets once for every shader graph that reads them (a graph's
 * "Global value" nodes): the player's position for grass that bends around
 * it, a water level, how wet the world is.
 *
 * ```ts
 * ShaderGlobals.set('player', [x, y, z]);
 * ShaderGlobals.set('wetness', 0.6);
 * ```
 *
 * A graph reads a global by its name; until a game sets it, the graph uses
 * the default it was made with.
 */
export class ShaderGlobals {
  private static readonly values = new Map<string, number[]>();

  /**
   * Sets a global for every graph, from the next draw on.
   * @param name The name the graph's node gives.
   * @param value A number, or 2 to 4 numbers (a vector or a colour).
   */
  public static set(name: string, value: number | readonly number[]): void {
    const numbers = typeof value === 'number' ? [value] : [...value];
    if (numbers.length === 0 || numbers.length > 4 || !numbers.every(Number.isFinite))
      throw new Error(`ShaderGlobals.set: ${name} must be 1 to 4 finite numbers.`);
    ShaderGlobals.values.set(name, numbers);
  }

  /** A global's value, or undefined when the game has not set it. */
  public static get(name: string): readonly number[] | undefined {
    return ShaderGlobals.values.get(name);
  }

  /** Forgets a global: graphs use their default again. */
  public static delete(name: string): void {
    ShaderGlobals.values.delete(name);
  }

  /** Forgets every global (a new scene, a new game). */
  public static clear(): void {
    ShaderGlobals.values.clear();
  }
}
