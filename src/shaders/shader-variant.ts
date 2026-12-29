/**
 * What a renderer needs its shader compiled with: skinned, instanced, cut by
 * alpha. The same defines give the same object, so variants are compared as they are.
 */
export class ShaderVariant {
  private static readonly all = new Map<string, ShaderVariant>();
  /** A mesh drawn once, as it is. */
  static readonly plain = ShaderVariant.of();

  private constructor(readonly defines: readonly string[]) {}

  /** @param defines Preprocessor defines, always given in the same order. */
  static of(...defines: string[]): ShaderVariant {
    const key = defines.join('\n');
    let variant = ShaderVariant.all.get(key);
    if (!variant) ShaderVariant.all.set(key, (variant = new ShaderVariant(defines)));
    return variant;
  }

  has(define: string): boolean {
    return this.defines.includes(define);
  }

  /** The same with another define. */
  with(define: string): ShaderVariant {
    return this.has(define) ? this : ShaderVariant.of(...this.defines, define);
  }

  /** The same without a define. */
  without(define: string): ShaderVariant {
    return this.has(define) ? ShaderVariant.of(...this.defines.filter((d) => d !== define)) : this;
  }
}
