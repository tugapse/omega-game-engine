// Brings a level of a cubemap from the GPU without making a frame wait for it.
import { CubeTarget } from './cube-target';
import { FACE_COUNT } from './cube-views';

/** Reads cubemaps. One at a time: asking again forgets what was on its way. */
export class CubeReader {
  private buffer: WebGLBuffer | null = null;
  private fence: WebGLSync | null = null;
  private side = 0;
  private hdr = true;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** The texels of each face now, stopping until the GPU has drawn them. */
  now(from: CubeTarget, level: number): Float32Array[] {
    const gl = this.gl, side = from.size >> level, faces: Float32Array[] = [];
    for (let face = 0; face < FACE_COUNT; face++) {
      from.bindFace(face, level);
      const texels = CubeReader.texels(from.hdr, side);
      gl.readPixels(0, 0, side, side, gl.RGBA, from.hdr ? gl.FLOAT : gl.UNSIGNED_BYTE, texels);
      faces.push(CubeReader.linear(texels));
    }
    return faces;
  }

  /** Starts reading; `take` gives the texels some frames later. */
  ask(from: CubeTarget, level: number): void {
    const gl = this.gl;
    this.side = from.size >> level;
    this.hdr = from.hdr;
    const bytes = CubeReader.texels(this.hdr, this.side).byteLength;
    this.buffer ??= gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes * FACE_COUNT, gl.STREAM_READ);
    for (let face = 0; face < FACE_COUNT; face++) {
      from.bindFace(face, level);
      gl.readPixels(0, 0, this.side, this.side, gl.RGBA, this.hdr ? gl.FLOAT : gl.UNSIGNED_BYTE, bytes * face);
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    if (this.fence) gl.deleteSync(this.fence);
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  /** The texels asked for, once; null while they are on their way. */
  take(): Float32Array[] | null {
    const gl = this.gl;
    if (!this.fence || gl.getSyncParameter(this.fence, gl.SYNC_STATUS) !== gl.SIGNALED) return null;
    gl.deleteSync(this.fence);
    this.fence = null;
    const all = CubeReader.texels(this.hdr, this.side, FACE_COUNT);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, all);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const texels = CubeReader.linear(all), face = this.side * this.side * 4;
    return Array.from({ length: FACE_COUNT }, (_, i) => texels.subarray(i * face, (i + 1) * face));
  }

  dispose(): void {
    if (this.fence) this.gl.deleteSync(this.fence);
    if (this.buffer) this.gl.deleteBuffer(this.buffer);
    this.fence = this.buffer = null;
  }

  private static texels(hdr: boolean, side: number, faces = 1): Float32Array | Uint8Array {
    const length = side * side * 4 * faces;
    return hdr ? new Float32Array(length) : new Uint8Array(length);
  }

  private static linear(texels: Float32Array | Uint8Array): Float32Array {
    return texels instanceof Float32Array ? texels : Float32Array.from(texels, (v) => v / 255);
  }
}
