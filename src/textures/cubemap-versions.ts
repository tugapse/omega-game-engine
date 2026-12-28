/** How many times each cubemap file changed since the start: what copies one makes it again when this grows. */
export class CubemapVersions {
  private static readonly versions = new Map<string, number>();

  static of(uri: string): number {
    return CubemapVersions.versions.get(uri) ?? 0;
  }

  /** Says that a file changed. */
  static changed(uri: string): void {
    CubemapVersions.versions.set(uri, CubemapVersions.of(uri) + 1);
  }
}
