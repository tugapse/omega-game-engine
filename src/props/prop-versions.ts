/** How many times each baked prop's file changed since it was first read, for what draws it to read it again. */
export class PropVersions {
  private static readonly versions = new Map<string, number>();
  /** Changes when any does. */
  static total = 0;

  static of(uri: string): number {
    return PropVersions.versions.get(uri) ?? 0;
  }

  /** The file of a prop has other contents. */
  static changed(uri: string): void {
    PropVersions.versions.set(uri, PropVersions.of(uri) + 1);
    PropVersions.total++;
  }
}
