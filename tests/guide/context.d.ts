/** What the examples of the guide take for granted: made in its first page, Getting started. */
import type * as Omega from '../../src';

declare global {
  const canvas: HTMLCanvasElement;
  const gl: WebGL2RenderingContext;
  const engine: Omega.Engine;
  const scene: Omega.Scene;
  const camera: Omega.Camera;
  function addMesh(name: string, shape: Omega.MeshData, color: Omega.Color): Omega.SceneEntity;
}
